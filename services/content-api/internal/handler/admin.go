package handler

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"yesopc.com/services/content-api/internal/svc"

	"golang.org/x/crypto/bcrypt"
)

func requireAdmin(w http.ResponseWriter, r *http.Request, svcCtx *svc.ServiceContext) (string, bool) {
	uid, ok := AuthAdminID(r, svcCtx)
	if !ok {
		if _, loggedIn := AuthUserID(r, svcCtx); loggedIn {
			writeErr(w, http.StatusForbidden, "需要管理员权限")
			return "", false
		}
		writeErr(w, http.StatusUnauthorized, "请先登录")
		return "", false
	}
	return uid, true
}

func logModeration(svcCtx *svc.ServiceContext, r *http.Request, adminID, targetType, targetID, action, reason string) {
	_, _ = svcCtx.DB.ExecContext(r.Context(), `
		INSERT INTO moderation_logs (admin_id, target_type, target_id, action, reason)
		VALUES ($1::uuid, $2, $3, $4, $5)`, adminID, targetType, targetID, action, reason)
}

// PromoteAdmins marks existing usernames as administrators.
func PromoteAdmins(db *sql.DB, names string) error {
	for _, name := range strings.Split(names, ",") {
		u := strings.TrimSpace(name)
		if u == "" {
			continue
		}
		if _, err := db.Exec(`UPDATE users SET is_admin = true WHERE username = $1`, u); err != nil {
			return err
		}
	}
	return nil
}

// EnsureBootstrapAdmin creates or promotes the bootstrap administrator when configured.
func EnsureBootstrapAdmin(db *sql.DB, username, password string) error {
	u := strings.TrimSpace(username)
	p := password
	if u == "" || p == "" {
		return nil
	}
	if !validUsername(u) || len(p) < 6 {
		return nil
	}
	var id string
	err := db.QueryRow(`SELECT id::text FROM users WHERE username = $1`, u).Scan(&id)
	if err == sql.ErrNoRows {
		hashed, hashErr := bcrypt.GenerateFromPassword([]byte(p), bcrypt.DefaultCost)
		if hashErr != nil {
			return hashErr
		}
		return db.QueryRow(`
			INSERT INTO users (username, password_hash, is_admin)
			VALUES ($1, $2, true)
			RETURNING id::text`, u, string(hashed)).Scan(&id)
	}
	if err != nil {
		return err
	}
	_, err = db.Exec(`UPDATE users SET is_admin = true, disabled = false WHERE id = $1::uuid`, id)
	return err
}

// AdminOverviewHandler GET /api/v1/admin/overview
func AdminOverviewHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if _, ok := requireAdmin(w, r, svcCtx); !ok {
			return
		}
		type counts struct {
			Users          int64 `json:"users"`
			DisabledUsers  int64 `json:"disabled_users"`
			Notes          int64 `json:"notes"`
			HiddenNotes    int64 `json:"hidden_notes"`
			Projects       int64 `json:"projects"`
			HiddenProjects int64 `json:"hidden_projects"`
			Opportunities  int64 `json:"opportunities"`
			HiddenJobs     int64 `json:"hidden_opportunities"`
			Comments       int64 `json:"comments"`
			HiddenComments int64 `json:"hidden_comments"`
			Articles       int64 `json:"articles"`
			HiddenArticles int64 `json:"hidden_articles"`
		}
		var c counts
		err := svcCtx.DB.QueryRowContext(r.Context(), `
			SELECT
				(SELECT count(*) FROM users),
				(SELECT count(*) FROM users WHERE disabled),
				(SELECT count(*) FROM notes),
				(SELECT count(*) FROM notes WHERE hidden),
				(SELECT count(*) FROM projects),
				(SELECT count(*) FROM projects WHERE hidden),
				(SELECT count(*) FROM opportunities),
				(SELECT count(*) FROM opportunities WHERE hidden),
				(SELECT count(*) FROM note_comments),
				(SELECT count(*) FROM note_comments WHERE hidden),
				(SELECT count(*) FROM articles),
				(SELECT count(*) FROM articles WHERE hidden)`).Scan(
			&c.Users, &c.DisabledUsers, &c.Notes, &c.HiddenNotes, &c.Projects, &c.HiddenProjects,
			&c.Opportunities, &c.HiddenJobs, &c.Comments, &c.HiddenComments, &c.Articles, &c.HiddenArticles)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, c)
	}
}

type adminUserRow struct {
	ID        string `json:"id"`
	Username  string `json:"username"`
	Name      string `json:"name"`
	IsAdmin   bool   `json:"is_admin"`
	Disabled  bool   `json:"disabled"`
	CreatedAt string `json:"created_at"`
}

// AdminUsersHandler GET/POST /api/v1/admin/users
func AdminUsersHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		adminID, ok := requireAdmin(w, r, svcCtx)
		if !ok {
			return
		}
		if r.Method == http.MethodGet {
			q := strings.TrimSpace(r.URL.Query().Get("q"))
			rows, err := svcCtx.DB.QueryContext(r.Context(), `
				SELECT u.id::text, u.username, COALESCE(p.display_name, ''), COALESCE(u.is_admin, false),
				       COALESCE(u.disabled, false), u.created_at
				FROM users u
				LEFT JOIN user_profiles p ON p.user_id = u.id
				WHERE ($1 = '' OR u.username ILIKE '%' || $1 || '%' OR COALESCE(p.display_name, '') ILIKE '%' || $1 || '%')
				ORDER BY u.created_at DESC
				LIMIT 200`, q)
			if err != nil {
				writeErr(w, http.StatusInternalServerError, err.Error())
				return
			}
			defer rows.Close()
			out := []adminUserRow{}
			for rows.Next() {
				var item adminUserRow
				var created time.Time
				if err := rows.Scan(&item.ID, &item.Username, &item.Name, &item.IsAdmin, &item.Disabled, &created); err != nil {
					writeErr(w, http.StatusInternalServerError, err.Error())
					return
				}
				item.CreatedAt = created.UTC().Format(time.RFC3339)
				out = append(out, item)
			}
			writeJSON(w, http.StatusOK, map[string]any{"items": out})
			return
		}
		if r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		var req struct {
			ID       string `json:"id"`
			Disabled bool   `json:"disabled"`
			Reason   string `json:"reason"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid json")
			return
		}
		req.ID = strings.TrimSpace(req.ID)
		if req.ID == "" {
			writeErr(w, http.StatusBadRequest, "缺少用户 id")
			return
		}
		if req.ID == adminID {
			writeErr(w, http.StatusBadRequest, "不能停用当前管理员账号")
			return
		}
		var isAdmin bool
		err := svcCtx.DB.QueryRowContext(r.Context(), `SELECT COALESCE(is_admin, false) FROM users WHERE id = $1::uuid`, req.ID).Scan(&isAdmin)
		if err == sql.ErrNoRows {
			writeErr(w, http.StatusNotFound, "用户不存在")
			return
		}
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		if isAdmin {
			writeErr(w, http.StatusBadRequest, "不能停用管理员账号")
			return
		}
		if _, err := svcCtx.DB.ExecContext(r.Context(), `UPDATE users SET disabled = $2 WHERE id = $1::uuid`, req.ID, req.Disabled); err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		if req.Disabled {
			_, _ = svcCtx.DB.ExecContext(r.Context(), `DELETE FROM sessions WHERE user_id = $1::uuid`, req.ID)
		}
		action := "enable_user"
		if req.Disabled {
			action = "disable_user"
		}
		logModeration(svcCtx, r, adminID, "user", req.ID, action, strings.TrimSpace(req.Reason))
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	}
}

type adminContentRow struct {
	ID        string `json:"id"`
	Type      string `json:"type"`
	Title     string `json:"title"`
	Body      string `json:"body"`
	Author    string `json:"author"`
	AuthorID  string `json:"author_id"`
	Hidden    bool   `json:"hidden"`
	CreatedAt string `json:"created_at"`
}

func contentQuery(kind string) (string, bool) {
	switch kind {
	case "note":
		return `
			SELECT n.id::text, COALESCE(NULLIF(n.title, ''), left(n.content_text, 40)), n.content_text,
			       COALESCE(u.username, ''), n.user_id::text, COALESCE(n.hidden, false), n.created_at
			FROM notes n
			LEFT JOIN users u ON u.id = n.user_id
			WHERE ($1 = '' OR n.title ILIKE '%' || $1 || '%' OR n.content_text ILIKE '%' || $1 || '%' OR COALESCE(u.username, '') ILIKE '%' || $1 || '%')
			  AND ($2 = '' OR ($2 = 'hidden' AND n.hidden) OR ($2 = 'visible' AND NOT n.hidden))
			ORDER BY n.created_at DESC
			LIMIT 200`, true
	case "article":
		return `
			SELECT a.id::text, a.title, COALESCE(a.summary, a.body_html, ''),
			       COALESCE(u.username, ''), COALESCE(a.user_id::text, ''), COALESCE(a.hidden, false), a.created_at
			FROM articles a
			LEFT JOIN users u ON u.id = a.user_id
			WHERE ($1 = '' OR a.title ILIKE '%' || $1 || '%' OR COALESCE(u.username, '') ILIKE '%' || $1 || '%')
			  AND ($2 = '' OR ($2 = 'hidden' AND a.hidden) OR ($2 = 'visible' AND NOT a.hidden))
			ORDER BY a.created_at DESC
			LIMIT 200`, true
	case "project":
		return `
			SELECT p.id::text, p.name, p.summary,
			       COALESCE(u.username, ''), p.user_id::text, COALESCE(p.hidden, false), p.created_at
			FROM projects p
			LEFT JOIN users u ON u.id = p.user_id
			WHERE ($1 = '' OR p.name ILIKE '%' || $1 || '%' OR p.summary ILIKE '%' || $1 || '%' OR COALESCE(u.username, '') ILIKE '%' || $1 || '%')
			  AND ($2 = '' OR ($2 = 'hidden' AND p.hidden) OR ($2 = 'visible' AND NOT p.hidden))
			ORDER BY p.created_at DESC
			LIMIT 200`, true
	case "opportunity":
		return `
			SELECT o.id::text, o.title, o.description,
			       COALESCE(u.username, ''), o.user_id::text, COALESCE(o.hidden, false), o.created_at
			FROM opportunities o
			LEFT JOIN users u ON u.id = o.user_id
			WHERE ($1 = '' OR o.title ILIKE '%' || $1 || '%' OR o.description ILIKE '%' || $1 || '%' OR COALESCE(u.username, '') ILIKE '%' || $1 || '%')
			  AND ($2 = '' OR ($2 = 'hidden' AND o.hidden) OR ($2 = 'visible' AND NOT o.hidden))
			ORDER BY o.created_at DESC
			LIMIT 200`, true
	case "comment":
		return `
			SELECT c.id::text, left(c.body, 40), c.body,
			       COALESCE(u.username, ''), c.user_id::text, COALESCE(c.hidden, false), c.created_at
			FROM note_comments c
			LEFT JOIN users u ON u.id = c.user_id
			WHERE ($1 = '' OR c.body ILIKE '%' || $1 || '%' OR COALESCE(u.username, '') ILIKE '%' || $1 || '%')
			  AND ($2 = '' OR ($2 = 'hidden' AND c.hidden) OR ($2 = 'visible' AND NOT c.hidden))
			ORDER BY c.created_at DESC
			LIMIT 200`, true
	default:
		return "", false
	}
}

// AdminContentHandler GET /api/v1/admin/content
func AdminContentHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if _, ok := requireAdmin(w, r, svcCtx); !ok {
			return
		}
		kind := strings.TrimSpace(r.URL.Query().Get("type"))
		if kind == "" {
			kind = "note"
		}
		q, ok := contentQuery(kind)
		if !ok {
			writeErr(w, http.StatusBadRequest, "type 仅支持 note/article/project/opportunity/comment")
			return
		}
		keyword := strings.TrimSpace(r.URL.Query().Get("q"))
		status := strings.TrimSpace(r.URL.Query().Get("status"))
		if status != "" && status != "hidden" && status != "visible" {
			writeErr(w, http.StatusBadRequest, "status 仅支持 hidden/visible")
			return
		}
		rows, err := svcCtx.DB.QueryContext(r.Context(), q, keyword, status)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		defer rows.Close()
		out := []adminContentRow{}
		for rows.Next() {
			var item adminContentRow
			var created time.Time
			if err := rows.Scan(&item.ID, &item.Title, &item.Body, &item.Author, &item.AuthorID, &item.Hidden, &created); err != nil {
				writeErr(w, http.StatusInternalServerError, err.Error())
				return
			}
			item.Type = kind
			item.CreatedAt = created.UTC().Format(time.RFC3339)
			out = append(out, item)
		}
		writeJSON(w, http.StatusOK, map[string]any{"items": out})
	}
}

func moderateTable(kind string) (string, bool) {
	switch kind {
	case "note":
		return "notes", true
	case "article":
		return "articles", true
	case "project":
		return "projects", true
	case "opportunity":
		return "opportunities", true
	case "comment":
		return "note_comments", true
	default:
		return "", false
	}
}

// AdminModerateHandler POST /api/v1/admin/moderate
func AdminModerateHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		adminID, ok := requireAdmin(w, r, svcCtx)
		if !ok {
			return
		}
		var req struct {
			Type   string `json:"type"`
			ID     string `json:"id"`
			Hidden bool   `json:"hidden"`
			Reason string `json:"reason"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid json")
			return
		}
		table, ok := moderateTable(strings.TrimSpace(req.Type))
		req.ID = strings.TrimSpace(req.ID)
		if !ok || req.ID == "" {
			writeErr(w, http.StatusBadRequest, "缺少审核对象")
			return
		}
		res, err := svcCtx.DB.ExecContext(r.Context(), `UPDATE `+table+` SET hidden = $2 WHERE id = $1::uuid`, req.ID, req.Hidden)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		n, _ := res.RowsAffected()
		if n == 0 {
			writeErr(w, http.StatusNotFound, "内容不存在")
			return
		}
		action := "restore"
		if req.Hidden {
			action = "hide"
		}
		logModeration(svcCtx, r, adminID, req.Type, req.ID, action, strings.TrimSpace(req.Reason))
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	}
}
