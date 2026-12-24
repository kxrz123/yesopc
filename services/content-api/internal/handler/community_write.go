package handler

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"

	"yesopc.com/services/content-api/internal/svc"
)

type profileReq struct {
	Name   string   `json:"name"`
	Role   string   `json:"role"`
	City   string   `json:"city"`
	Stage  string   `json:"stage"`
	Bio    string   `json:"bio"`
	Skills []string `json:"skills"`
	Open   *bool    `json:"open"`
}

type prefReq struct {
	Open     *bool `json:"open"`
	Quiet    *bool `json:"quiet"`
	Personal *bool `json:"personal"`
}

type likeReq struct {
	NoteID string `json:"note_id"`
}

type commentReq struct {
	NoteID string `json:"note_id"`
	Text   string `json:"text"`
}

type projectReq struct {
	Name     string `json:"name"`
	Desc     string `json:"desc"`
	About    string `json:"about"`
	Category string `json:"category"`
	Stage    string `json:"stage"`
}

type opportunityReq struct {
	Title string   `json:"title"`
	Kind  string   `json:"kind"`
	City  string   `json:"city"`
	Pay   string   `json:"pay"`
	Desc  string   `json:"desc"`
	Tags  []string `json:"tags"`
}

type saveReq struct {
	Type string `json:"type"`
	ID   string `json:"id"`
}

type messageReq struct {
	UserID        string `json:"user_id"`
	Text          string `json:"text"`
	OpportunityID string `json:"opportunity_id"`
}

func requireUser(w http.ResponseWriter, r *http.Request, svcCtx *svc.ServiceContext) (string, bool) {
	uid, ok := AuthUserID(r, svcCtx)
	if !ok {
		writeErr(w, http.StatusUnauthorized, "请先登录")
		return "", false
	}
	ensureProfile(svcCtx, r, uid)
	return uid, true
}

func clip(s string, n int) string {
	s = strings.TrimSpace(s)
	r := []rune(s)
	if len(r) > n {
		return string(r[:n])
	}
	return s
}

func validStage(s string) bool {
	switch s {
	case "起步期", "验证期", "增长期", "稳定期":
		return true
	}
	return false
}

// UpdateProfileHandler PUT /api/v1/users/profile
func UpdateProfileHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPut && r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		uid, ok := requireUser(w, r, svcCtx)
		if !ok {
			return
		}
		var req profileReq
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid json")
			return
		}
		name := clip(req.Name, 16)
		if name == "" {
			writeErr(w, http.StatusBadRequest, "昵称不能为空")
			return
		}
		stage := strings.TrimSpace(req.Stage)
		if !validStage(stage) {
			stage = "起步期"
		}
		skills := req.Skills
		if skills == nil {
			skills = []string{}
		}
		if len(skills) > 5 {
			skills = skills[:5]
		}
		raw, _ := json.Marshal(skills)
		open := true
		if req.Open != nil {
			open = *req.Open
		}
		_, err := svcCtx.DB.ExecContext(r.Context(), `
			INSERT INTO user_profiles (user_id, display_name, role, city, bio, skills, stage, open_to_collab, updated_at)
			VALUES ($1::uuid, $2, $3, $4, $5, $6::jsonb, $7, $8, now())
			ON CONFLICT (user_id) DO UPDATE SET
				display_name = EXCLUDED.display_name,
				role = EXCLUDED.role,
				city = EXCLUDED.city,
				bio = EXCLUDED.bio,
				skills = EXCLUDED.skills,
				stage = EXCLUDED.stage,
				open_to_collab = EXCLUDED.open_to_collab,
				updated_at = now()`,
			uid, name, clip(req.Role, 22), clip(req.City, 16), clip(req.Bio, 160), string(raw), stage, open)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		_, _ = svcCtx.DB.ExecContext(r.Context(), `
			INSERT INTO user_preferences (user_id, open_to_collab, updated_at)
			VALUES ($1::uuid, $2, now())
			ON CONFLICT (user_id) DO UPDATE SET open_to_collab = EXCLUDED.open_to_collab, updated_at = now()`,
			uid, open)
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	}
}

// UpdatePreferencesHandler PUT /api/v1/users/preferences
func UpdatePreferencesHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPut && r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		uid, ok := requireUser(w, r, svcCtx)
		if !ok {
			return
		}
		var req prefReq
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid json")
			return
		}
		var open, quiet, personal bool
		_ = svcCtx.DB.QueryRowContext(r.Context(), `
			SELECT COALESCE(open_to_collab,true), COALESCE(quiet,false), COALESCE(default_private,false)
			FROM user_preferences WHERE user_id = $1::uuid`, uid).Scan(&open, &quiet, &personal)
		if req.Open != nil {
			open = *req.Open
		}
		if req.Quiet != nil {
			quiet = *req.Quiet
		}
		if req.Personal != nil {
			personal = *req.Personal
		}
		_, err := svcCtx.DB.ExecContext(r.Context(), `
			INSERT INTO user_preferences (user_id, open_to_collab, quiet, default_private, updated_at)
			VALUES ($1::uuid, $2, $3, $4, now())
			ON CONFLICT (user_id) DO UPDATE SET
				open_to_collab = EXCLUDED.open_to_collab,
				quiet = EXCLUDED.quiet,
				default_private = EXCLUDED.default_private,
				updated_at = now()`, uid, open, quiet, personal)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		_, _ = svcCtx.DB.ExecContext(r.Context(), `
			UPDATE user_profiles SET open_to_collab = $2, updated_at = now() WHERE user_id = $1::uuid`, uid, open)
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	}
}

// ToggleLikeHandler POST /api/v1/likes
func ToggleLikeHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		uid, ok := requireUser(w, r, svcCtx)
		if !ok {
			return
		}
		var req likeReq
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid json")
			return
		}
		noteID := strings.TrimSpace(req.NoteID)
		if noteID == "" {
			writeErr(w, http.StatusBadRequest, "note_id 必填")
			return
		}
		var noteOK bool
		if err := svcCtx.DB.QueryRowContext(r.Context(), `
			SELECT EXISTS(SELECT 1 FROM notes WHERE id = $1::uuid AND visibility = 'public' AND COALESCE(hidden, false) = false)`,
			noteID).Scan(&noteOK); err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		if !noteOK {
			writeErr(w, http.StatusNotFound, "动态不存在")
			return
		}
		var exists bool
		if err := svcCtx.DB.QueryRowContext(r.Context(), `
			SELECT EXISTS(SELECT 1 FROM note_likes WHERE user_id = $1::uuid AND note_id = $2::uuid)`,
			uid, noteID).Scan(&exists); err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		if exists {
			_, err := svcCtx.DB.ExecContext(r.Context(), `DELETE FROM note_likes WHERE user_id = $1::uuid AND note_id = $2::uuid`, uid, noteID)
			if err != nil {
				writeErr(w, http.StatusInternalServerError, err.Error())
				return
			}
			writeJSON(w, http.StatusOK, map[string]any{"liked": false})
			return
		}
		_, err := svcCtx.DB.ExecContext(r.Context(), `
			INSERT INTO note_likes (user_id, note_id) VALUES ($1::uuid, $2::uuid)
			ON CONFLICT DO NOTHING`, uid, noteID)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"liked": true})
	}
}

// CreateCommentHandler POST /api/v1/comments
func CreateCommentHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		uid, ok := requireUser(w, r, svcCtx)
		if !ok {
			return
		}
		var req commentReq
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid json")
			return
		}
		text := clip(req.Text, 500)
		if text == "" || strings.TrimSpace(req.NoteID) == "" {
			writeErr(w, http.StatusBadRequest, "回复内容不能为空")
			return
		}
		var vis string
		var hidden bool
		err := svcCtx.DB.QueryRowContext(r.Context(), `SELECT visibility, COALESCE(hidden, false) FROM notes WHERE id = $1::uuid`, req.NoteID).Scan(&vis, &hidden)
		if err == sql.ErrNoRows || vis != "public" || hidden {
			writeErr(w, http.StatusNotFound, "动态不存在")
			return
		}
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		_, err = svcCtx.DB.ExecContext(r.Context(), `
			INSERT INTO note_comments (note_id, user_id, body) VALUES ($1::uuid, $2::uuid, $3)`,
			req.NoteID, uid, text)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusCreated, map[string]any{"ok": true})
	}
}

// CreateProjectHandler POST /api/v1/projects
func CreateProjectHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		uid, ok := requireUser(w, r, svcCtx)
		if !ok {
			return
		}
		var req projectReq
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid json")
			return
		}
		name := clip(req.Name, 50)
		desc := clip(req.Desc, 60)
		about := clip(req.About, 1500)
		if name == "" || desc == "" || about == "" {
			writeErr(w, http.StatusBadRequest, "请完整填写项目名称、介绍和说明")
			return
		}
		category := clip(req.Category, 20)
		if category == "" {
			category = "AI 工具"
		}
		stage := clip(req.Stage, 12)
		if stage == "" {
			stage = "内测中"
		}
		var id string
		err := svcCtx.DB.QueryRowContext(r.Context(), `
			INSERT INTO projects (user_id, name, summary, about, category, stage, logo_index)
			VALUES ($1::uuid, $2, $3, $4, $5, $6, 0)
			RETURNING id::text`, uid, name, desc, about, category, stage).Scan(&id)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusCreated, map[string]any{"id": id})
	}
}

// CreateOpportunityHandler POST /api/v1/opportunities
func CreateOpportunityHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		uid, ok := requireUser(w, r, svcCtx)
		if !ok {
			return
		}
		var req opportunityReq
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid json")
			return
		}
		title := clip(req.Title, 50)
		desc := clip(req.Desc, 1500)
		city := clip(req.City, 18)
		pay := clip(req.Pay, 32)
		if title == "" || desc == "" || city == "" || pay == "" {
			writeErr(w, http.StatusBadRequest, "请完整填写机会信息")
			return
		}
		kind := clip(req.Kind, 12)
		if kind == "" {
			kind = "项目合作"
		}
		tags := req.Tags
		if tags == nil {
			tags = []string{}
		}
		raw, _ := json.Marshal(tags)
		var id string
		err := svcCtx.DB.QueryRowContext(r.Context(), `
			INSERT INTO opportunities (user_id, title, kind, city, pay, description, tags)
			VALUES ($1::uuid, $2, $3, $4, $5, $6, $7::jsonb)
			RETURNING id::text`, uid, title, kind, city, pay, desc, string(raw)).Scan(&id)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusCreated, map[string]any{"id": id})
	}
}

func saveTargetOK(svcCtx *svc.ServiceContext, r *http.Request, kind, id string) bool {
	var q string
	switch kind {
	case "post":
		q = `SELECT EXISTS(SELECT 1 FROM notes WHERE id = $1::uuid AND visibility = 'public' AND COALESCE(hidden, false) = false)`
	case "article":
		q = `SELECT EXISTS(SELECT 1 FROM articles WHERE id = $1::uuid AND status = 'published' AND COALESCE(hidden, false) = false)`
	case "project":
		q = `SELECT EXISTS(SELECT 1 FROM projects WHERE id = $1::uuid AND COALESCE(hidden, false) = false)`
	case "opportunity":
		q = `SELECT EXISTS(SELECT 1 FROM opportunities WHERE id = $1::uuid AND COALESCE(hidden, false) = false)`
	default:
		return false
	}
	var ok bool
	_ = svcCtx.DB.QueryRowContext(r.Context(), q, id).Scan(&ok)
	return ok
}

// SaveHandler POST/DELETE /api/v1/saves
func SaveHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		uid, ok := requireUser(w, r, svcCtx)
		if !ok {
			return
		}
		kind := strings.TrimSpace(r.URL.Query().Get("type"))
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if r.Method == http.MethodPost {
			var req saveReq
			if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
				writeErr(w, http.StatusBadRequest, "invalid json")
				return
			}
			kind, id = strings.TrimSpace(req.Type), strings.TrimSpace(req.ID)
		}
		if r.Method != http.MethodPost && r.Method != http.MethodDelete {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		if kind == "" || id == "" {
			writeErr(w, http.StatusBadRequest, "type 与 id 必填")
			return
		}
		if r.Method == http.MethodDelete {
			_, _ = svcCtx.DB.ExecContext(r.Context(), `
				DELETE FROM user_saves WHERE user_id = $1::uuid AND target_type = $2 AND target_id = $3::uuid`,
				uid, kind, id)
			if kind == "article" {
				_, _ = svcCtx.DB.ExecContext(r.Context(), `
					DELETE FROM user_article_favorites WHERE user_id = $1::uuid AND article_id = $2::uuid`, uid, id)
			}
			writeJSON(w, http.StatusOK, map[string]any{"saved": false})
			return
		}
		if !saveTargetOK(svcCtx, r, kind, id) {
			writeErr(w, http.StatusNotFound, "内容不存在")
			return
		}
		_, err := svcCtx.DB.ExecContext(r.Context(), `
			INSERT INTO user_saves (user_id, target_type, target_id)
			VALUES ($1::uuid, $2, $3::uuid)
			ON CONFLICT DO NOTHING`, uid, kind, id)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		if kind == "article" {
			_, _ = svcCtx.DB.ExecContext(r.Context(), `
				INSERT INTO user_article_favorites (user_id, article_id)
				VALUES ($1::uuid, $2::uuid)
				ON CONFLICT (user_id, article_id) DO NOTHING`, uid, id)
		}
		writeJSON(w, http.StatusOK, map[string]any{"saved": true})
	}
}

// MessagesHandler GET/POST /api/v1/messages
func MessagesHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		uid, ok := requireUser(w, r, svcCtx)
		if !ok {
			return
		}
		if r.Method == http.MethodGet {
			writeJSON(w, http.StatusOK, map[string]any{"ok": true})
			return
		}
		if r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		var req messageReq
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeErr(w, http.StatusBadRequest, "invalid json")
			return
		}
		peer := strings.TrimSpace(req.UserID)
		text := clip(req.Text, 600)
		if peer == "" || text == "" {
			writeErr(w, http.StatusBadRequest, "消息不能为空")
			return
		}
		if peer == uid {
			writeErr(w, http.StatusBadRequest, "不能给自己发私信")
			return
		}
		var exists bool
		if err := svcCtx.DB.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM users WHERE id = $1::uuid)`, peer).Scan(&exists); err != nil || !exists {
			writeErr(w, http.StatusNotFound, "对方不存在")
			return
		}
		var job any
		if oid := strings.TrimSpace(req.OpportunityID); oid != "" {
			var existsJob bool
			if err := svcCtx.DB.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM opportunities WHERE id = $1::uuid)`, oid).Scan(&existsJob); err != nil {
				writeErr(w, http.StatusInternalServerError, err.Error())
				return
			}
			if !existsJob {
				writeErr(w, http.StatusNotFound, "机会不存在")
				return
			}
			job = oid
		}
		_, err := svcCtx.DB.ExecContext(r.Context(), `
			INSERT INTO dm_messages (sender_id, recipient_id, body, opportunity_id)
			VALUES ($1::uuid, $2::uuid, $3, $4)`, uid, peer, text, job)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusCreated, map[string]any{"ok": true})
	}
}

// ReadMessagesHandler POST /api/v1/messages/read
func ReadMessagesHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		uid, ok := requireUser(w, r, svcCtx)
		if !ok {
			return
		}
		peer := strings.TrimSpace(r.URL.Query().Get("user_id"))
		var err error
		if peer == "" {
			_, err = svcCtx.DB.ExecContext(r.Context(), `
				UPDATE dm_messages SET read_at = now()
				WHERE recipient_id = $1::uuid AND read_at IS NULL`, uid)
		} else {
			_, err = svcCtx.DB.ExecContext(r.Context(), `
				UPDATE dm_messages SET read_at = now()
				WHERE recipient_id = $1::uuid AND sender_id = $2::uuid AND read_at IS NULL`, uid, peer)
		}
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	}
}
