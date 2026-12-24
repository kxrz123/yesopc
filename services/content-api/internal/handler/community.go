package handler

import (
	"encoding/json"
	"html"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"yesopc.com/services/content-api/internal/svc"
)

type communityPerson struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	Role      string   `json:"role"`
	City      string   `json:"city"`
	Bio       string   `json:"bio"`
	Skills    []string `json:"skills"`
	Stage     string   `json:"stage"`
	Followers int64    `json:"followers"`
	Avatar    int      `json:"avatar"`
	Open      bool     `json:"open"`
}

type communityPost struct {
	ID         string `json:"id"`
	Author     string `json:"author"`
	Title      string `json:"title"`
	Text       string `json:"text"`
	Time       string `json:"time"`
	CreatedAt  string `json:"created_at"`
	Tag        string `json:"tag"`
	Likes      int64  `json:"likes"`
	Comments   int64  `json:"comments"`
	Project    string `json:"project,omitempty"`
	Visibility string `json:"visibility,omitempty"`
	Private    bool   `json:"private,omitempty"`
}

type communityProject struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Desc     string `json:"desc"`
	Author   string `json:"author"`
	Category string `json:"category"`
	Stage    string `json:"stage"`
	Likes    int64  `json:"likes"`
	About    string `json:"about"`
	Logo     int    `json:"logo"`
}

type communityJob struct {
	ID     string   `json:"id"`
	Title  string   `json:"title"`
	Author string   `json:"author"`
	Kind   string   `json:"kind"`
	City   string   `json:"city"`
	Pay    string   `json:"pay"`
	Desc   string   `json:"desc"`
	Tags   []string `json:"tags"`
	Time   string   `json:"time"`
}

type communityArticle struct {
	ID     string `json:"id"`
	Author string `json:"author"`
	Title  string `json:"title"`
	Desc   string `json:"desc"`
	Tag    string `json:"tag"`
	Time   string `json:"time"`
	Body   string `json:"body"`
}

type rankingItem struct {
	Title    string  `json:"title"`
	Category string  `json:"category"`
	Metric   float64 `json:"metric"`
	Detail   string  `json:"detail"`
	Memory   string  `json:"memory,omitempty"`
}

type rankingBoard struct {
	ID    string        `json:"id"`
	Name  string        `json:"name"`
	Unit  string        `json:"unit"`
	Rule  string        `json:"rule"`
	Items []rankingItem `json:"items"`
}

type communityMe struct {
	communityPerson
	Username string `json:"username"`
}

type communityState struct {
	Following   []string            `json:"following"`
	Saved       []string            `json:"saved"`
	Liked       []string            `json:"liked"`
	Unread      int                 `json:"unread"`
	Preferences map[string]bool     `json:"preferences"`
	Private     []communityPost     `json:"private"`
	Threads     map[string][]dmItem `json:"threads"`
}

type dmItem struct {
	ID    string `json:"id"`
	From  string `json:"from"`
	Text  string `json:"text"`
	Time  string `json:"time"`
	Stamp int64  `json:"stamp"`
	Job   string `json:"job,omitempty"`
	Mine  bool   `json:"mine"`
}

type inboxContact struct {
	ID     string `json:"id"`
	Text   string `json:"text"`
	Time   string `json:"time"`
	Stamp  int64  `json:"stamp"`
	Unread bool   `json:"unread"`
}

var htmlTagRe = regexp.MustCompile(`(?s)<[^>]*>`)

func relTime(t time.Time) string {
	d := time.Since(t)
	switch {
	case d < time.Minute:
		return "刚刚"
	case d < time.Hour:
		return itoa(int(d.Minutes())) + " 分钟前"
	case d < 24*time.Hour:
		return itoa(int(d.Hours())) + " 小时前"
	case d < 48*time.Hour:
		return "昨天"
	default:
		return t.In(time.FixedZone("CST", 8*3600)).Format("1 月 2 日")
	}
}

func itoa(n int) string {
	if n <= 0 {
		return "0"
	}
	var b [12]byte
	i := len(b)
	for n > 0 {
		i--
		b[i] = byte('0' + n%10)
		n /= 10
	}
	return string(b[i:])
}

func parseJSONStrings(raw []byte) []string {
	if len(raw) == 0 {
		return []string{}
	}
	var out []string
	if err := json.Unmarshal(raw, &out); err != nil || out == nil {
		return []string{}
	}
	return out
}

func htmlToText(s string) string {
	s = strings.ReplaceAll(s, "<br>", "\n")
	s = strings.ReplaceAll(s, "<br/>", "\n")
	s = strings.ReplaceAll(s, "<br />", "\n")
	s = strings.ReplaceAll(s, "</p>", "\n\n")
	s = strings.ReplaceAll(s, "</h2>", "\n\n")
	s = htmlTagRe.ReplaceAllString(s, "")
	s = html.UnescapeString(s)
	return strings.TrimSpace(s)
}

func readMinutes(body string) string {
	n := utf8.RuneCountInString(body)
	m := n / 350
	if m < 1 {
		m = 1
	}
	return itoa(m) + " 分钟"
}

func avatarIndex(id string, stored int) int {
	if stored >= 1 && stored <= 8 {
		return stored
	}
	sum := 0
	for i := 0; i < len(id); i++ {
		sum += int(id[i])
	}
	return sum%8 + 1
}

func ensureProfile(svcCtx *svc.ServiceContext, r *http.Request, uid string) {
	_, _ = svcCtx.DB.ExecContext(r.Context(), `
		INSERT INTO user_profiles (user_id, display_name, avatar_index)
		SELECT id, username, (abs(hashtext(id::text)) % 8) + 1
		FROM users WHERE id = $1::uuid
		ON CONFLICT (user_id) DO NOTHING`, uid)
	_, _ = svcCtx.DB.ExecContext(r.Context(), `
		INSERT INTO user_preferences (user_id)
		VALUES ($1::uuid)
		ON CONFLICT (user_id) DO NOTHING`, uid)
}

func scanPerson(id, username, display, role, city, bio string, skills []byte, stage string, followers int64, avatar int, open bool) communityPerson {
	name := strings.TrimSpace(display)
	if name == "" {
		name = username
	}
	if strings.TrimSpace(role) == "" {
		role = "创业者"
	}
	if strings.TrimSpace(stage) == "" {
		stage = "起步期"
	}
	return communityPerson{
		ID: id, Name: name, Role: role, City: city, Bio: bio,
		Skills: parseJSONStrings(skills), Stage: stage, Followers: followers,
		Avatar: avatarIndex(id, avatar), Open: open,
	}
}

// CommunityHandler GET /api/v1/community
func CommunityHandler(svcCtx *svc.ServiceContext) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		uid := optionalAuthUserID(r, svcCtx)
		if uid != "" {
			ensureProfile(svcCtx, r, uid)
		}

		people, err := listPeople(svcCtx, r)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		posts, threads, err := listPublicPosts(svcCtx, r)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		projects, err := listProjects(svcCtx, r)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		jobs, err := listOpportunities(svcCtx, r)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		articles, err := listPublishedArticles(svcCtx, r)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		rankings, err := listRankings(svcCtx, r)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}

		resp := map[string]any{
			"people": people, "posts": posts, "projects": projects,
			"opportunities": jobs, "articles": articles, "threads": threads,
			"rankings": rankings, "me": nil, "state": nil,
		}
		if uid != "" {
			me, st, err := loadMeState(svcCtx, r, uid)
			if err != nil {
				writeErr(w, http.StatusInternalServerError, err.Error())
				return
			}
			found := false
			for _, p := range people {
				if p.ID == uid {
					found = true
					break
				}
			}
			if !found {
				people = append([]communityPerson{me.communityPerson}, people...)
				resp["people"] = people
			}
			resp["me"] = me
			resp["state"] = st
		}
		writeJSON(w, http.StatusOK, resp)
	}
}

func listPeople(svcCtx *svc.ServiceContext, r *http.Request) ([]communityPerson, error) {
	rows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT
			u.id::text,
			u.username,
			COALESCE(p.display_name, ''),
			COALESCE(p.role, ''),
			COALESCE(p.city, ''),
			COALESCE(p.bio, ''),
			COALESCE(p.skills, '[]'::jsonb),
			COALESCE(p.stage, '起步期'),
			(SELECT count(*) FROM user_follows f WHERE f.follow_user_id = u.id),
			COALESCE(p.avatar_index, 0),
			COALESCE(p.open_to_collab, true)
		FROM users u
		LEFT JOIN user_profiles p ON p.user_id = u.id
		WHERE COALESCE(u.disabled, false) = false
		ORDER BY u.created_at DESC
		LIMIT 200`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []communityPerson{}
	for rows.Next() {
		var id, username, display, role, city, bio, stage string
		var skills []byte
		var followers int64
		var avatar int
		var open bool
		if err := rows.Scan(&id, &username, &display, &role, &city, &bio, &skills, &stage, &followers, &avatar, &open); err != nil {
			return nil, err
		}
		out = append(out, scanPerson(id, username, display, role, city, bio, skills, stage, followers, avatar, open))
	}
	return out, rows.Err()
}

func listPublicPosts(svcCtx *svc.ServiceContext, r *http.Request) ([]communityPost, map[string][][]string, error) {
	rows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT
			n.id::text,
			n.user_id::text,
			COALESCE(n.title, ''),
			n.content_text,
			n.created_at,
			COALESCE(n.topic, ''),
			(SELECT count(*) FROM note_likes l WHERE l.note_id = n.id),
			(SELECT count(*) FROM note_comments c WHERE c.note_id = n.id AND COALESCE(c.hidden, false) = false),
			COALESCE(n.project_id::text, '')
		FROM notes n
		LEFT JOIN users u ON u.id = n.user_id
		WHERE n.visibility = 'public' AND COALESCE(n.hidden, false) = false AND COALESCE(u.disabled, false) = false
		ORDER BY n.created_at DESC
		LIMIT 200`)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()
	posts := []communityPost{}
	ids := []string{}
	for rows.Next() {
		var p communityPost
		var created time.Time
		if err := rows.Scan(&p.ID, &p.Author, &p.Title, &p.Text, &created, &p.Tag, &p.Likes, &p.Comments, &p.Project); err != nil {
			return nil, nil, err
		}
		p.CreatedAt = created.UTC().Format(time.RFC3339)
		p.Time = relTime(created)
		if p.Tag == "" {
			p.Tag = "创业日常"
		}
		posts = append(posts, p)
		ids = append(ids, p.ID)
	}
	threads, err := loadThreads(svcCtx, r, ids)
	return posts, threads, err
}

func loadThreads(svcCtx *svc.ServiceContext, r *http.Request, ids []string) (map[string][][]string, error) {
	out := map[string][][]string{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT note_id::text, user_id::text, body
		FROM note_comments
		WHERE COALESCE(hidden, false) = false
		ORDER BY created_at ASC
		LIMIT 2000`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var noteID, userID, body string
		if err := rows.Scan(&noteID, &userID, &body); err != nil {
			return nil, err
		}
		out[noteID] = append(out[noteID], []string{userID, body})
	}
	return out, rows.Err()
}

func listProjects(svcCtx *svc.ServiceContext, r *http.Request) ([]communityProject, error) {
	rows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT
			p.id::text, p.name, p.summary, p.user_id::text, p.category, p.stage, p.about, p.logo_index,
			(SELECT count(*) FROM user_saves s WHERE s.target_type = 'project' AND s.target_id = p.id)
		FROM projects p
		LEFT JOIN users u ON u.id = p.user_id
		WHERE COALESCE(p.hidden, false) = false AND COALESCE(u.disabled, false) = false
		ORDER BY p.created_at DESC
		LIMIT 200`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []communityProject{}
	for rows.Next() {
		var p communityProject
		if err := rows.Scan(&p.ID, &p.Name, &p.Desc, &p.Author, &p.Category, &p.Stage, &p.About, &p.Logo, &p.Likes); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func listOpportunities(svcCtx *svc.ServiceContext, r *http.Request) ([]communityJob, error) {
	rows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT o.id::text, o.title, o.user_id::text, o.kind, o.city, o.pay, o.description, o.tags, o.created_at
		FROM opportunities o
		LEFT JOIN users u ON u.id = o.user_id
		WHERE COALESCE(o.hidden, false) = false AND COALESCE(u.disabled, false) = false
		ORDER BY o.created_at DESC
		LIMIT 200`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []communityJob{}
	for rows.Next() {
		var j communityJob
		var tags []byte
		var created time.Time
		if err := rows.Scan(&j.ID, &j.Title, &j.Author, &j.Kind, &j.City, &j.Pay, &j.Desc, &tags, &created); err != nil {
			return nil, err
		}
		j.Tags = parseJSONStrings(tags)
		j.Time = relTime(created)
		out = append(out, j)
	}
	return out, rows.Err()
}

func listPublishedArticles(svcCtx *svc.ServiceContext, r *http.Request) ([]communityArticle, error) {
	rows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT id::text, user_id::text, title, COALESCE(summary, ''), COALESCE(body_html, ''), created_at
		FROM articles
		WHERE status = 'published' AND COALESCE(hidden, false) = false
		ORDER BY COALESCE(published_at, created_at) DESC
		LIMIT 100`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []communityArticle{}
	for rows.Next() {
		var a communityArticle
		var body string
		var created time.Time
		if err := rows.Scan(&a.ID, &a.Author, &a.Title, &a.Desc, &body, &created); err != nil {
			return nil, err
		}
		a.Body = htmlToText(body)
		if a.Desc == "" {
			runes := []rune(a.Body)
			if len(runes) > 90 {
				a.Desc = string(runes[:90])
			} else {
				a.Desc = a.Body
			}
		}
		a.Tag = "经营实务"
		a.Time = readMinutes(a.Body)
		out = append(out, a)
	}
	return out, rows.Err()
}

func listRankings(svcCtx *svc.ServiceContext, r *http.Request) ([]rankingBoard, error) {
	rows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT id, name, unit, rule FROM ranking_boards ORDER BY sort_order, id`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	boards := []rankingBoard{}
	for rows.Next() {
		var b rankingBoard
		if err := rows.Scan(&b.ID, &b.Name, &b.Unit, &b.Rule); err != nil {
			return nil, err
		}
		b.Items = []rankingItem{}
		boards = append(boards, b)
	}
	itemRows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT board_id, title, category, metric, detail, memory
		FROM ranking_items
		ORDER BY board_id, sort_order`)
	if err != nil {
		return nil, err
	}
	defer itemRows.Close()
	byBoard := map[string][]rankingItem{}
	for itemRows.Next() {
		var board string
		var it rankingItem
		if err := itemRows.Scan(&board, &it.Title, &it.Category, &it.Metric, &it.Detail, &it.Memory); err != nil {
			return nil, err
		}
		byBoard[board] = append(byBoard[board], it)
	}
	for i := range boards {
		if items := byBoard[boards[i].ID]; items != nil {
			boards[i].Items = items
		}
	}
	return boards, itemRows.Err()
}

func loadMeState(svcCtx *svc.ServiceContext, r *http.Request, uid string) (*communityMe, *communityState, error) {
	var username, display, role, city, bio, stage string
	var skills []byte
	var followers int64
	var avatar int
	var open bool
	err := svcCtx.DB.QueryRowContext(r.Context(), `
		SELECT
			u.username,
			COALESCE(p.display_name, ''),
			COALESCE(p.role, ''),
			COALESCE(p.city, ''),
			COALESCE(p.bio, ''),
			COALESCE(p.skills, '[]'::jsonb),
			COALESCE(p.stage, '起步期'),
			(SELECT count(*) FROM user_follows f WHERE f.follow_user_id = u.id),
			COALESCE(p.avatar_index, 0),
			COALESCE(p.open_to_collab, true)
		FROM users u
		LEFT JOIN user_profiles p ON p.user_id = u.id
		WHERE u.id = $1::uuid`, uid).Scan(&username, &display, &role, &city, &bio, &skills, &stage, &followers, &avatar, &open)
	if err != nil {
		return nil, nil, err
	}
	me := &communityMe{communityPerson: scanPerson(uid, username, display, role, city, bio, skills, stage, followers, avatar, open), Username: username}

	st := &communityState{
		Following: []string{}, Saved: []string{}, Liked: []string{},
		Preferences: map[string]bool{"open": open, "quiet": false, "personal": false},
		Private:     []communityPost{}, Threads: map[string][]dmItem{},
	}
	_ = svcCtx.DB.QueryRowContext(r.Context(), `
		SELECT COALESCE(open_to_collab, true), COALESCE(quiet, false), COALESCE(default_private, false)
		FROM user_preferences WHERE user_id = $1::uuid`, uid).Scan(&open, new(bool), new(bool))
	var quiet, personal bool
	_ = svcCtx.DB.QueryRowContext(r.Context(), `
		SELECT COALESCE(open_to_collab, true), COALESCE(quiet, false), COALESCE(default_private, false)
		FROM user_preferences WHERE user_id = $1::uuid`, uid).Scan(&open, &quiet, &personal)
	st.Preferences["open"] = open
	st.Preferences["quiet"] = quiet
	st.Preferences["personal"] = personal

	followRows, err := svcCtx.DB.QueryContext(r.Context(), `SELECT follow_user_id::text FROM user_follows WHERE user_id = $1::uuid`, uid)
	if err != nil {
		return nil, nil, err
	}
	for followRows.Next() {
		var id string
		if err := followRows.Scan(&id); err != nil {
			followRows.Close()
			return nil, nil, err
		}
		st.Following = append(st.Following, id)
	}
	followRows.Close()

	saveRows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT target_type || '/' || target_id::text FROM user_saves WHERE user_id = $1::uuid
		UNION
		SELECT 'article/' || article_id::text FROM user_article_favorites WHERE user_id = $1::uuid`, uid)
	if err != nil {
		return nil, nil, err
	}
	seen := map[string]struct{}{}
	for saveRows.Next() {
		var key string
		if err := saveRows.Scan(&key); err != nil {
			saveRows.Close()
			return nil, nil, err
		}
		if _, ok := seen[key]; ok {
			continue
		}
		seen[key] = struct{}{}
		st.Saved = append(st.Saved, key)
	}
	saveRows.Close()

	likeRows, err := svcCtx.DB.QueryContext(r.Context(), `SELECT note_id::text FROM note_likes WHERE user_id = $1::uuid`, uid)
	if err != nil {
		return nil, nil, err
	}
	for likeRows.Next() {
		var id string
		if err := likeRows.Scan(&id); err != nil {
			likeRows.Close()
			return nil, nil, err
		}
		st.Liked = append(st.Liked, id)
	}
	likeRows.Close()

	privRows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT id::text, COALESCE(title,''), content_text, created_at, COALESCE(topic,''), COALESCE(project_id::text,'')
		FROM notes WHERE user_id = $1::uuid AND visibility = 'private'
		ORDER BY created_at DESC LIMIT 100`, uid)
	if err != nil {
		return nil, nil, err
	}
	for privRows.Next() {
		var p communityPost
		var created time.Time
		if err := privRows.Scan(&p.ID, &p.Title, &p.Text, &created, &p.Tag, &p.Project); err != nil {
			privRows.Close()
			return nil, nil, err
		}
		p.Author = uid
		p.Time = relTime(created)
		p.Private = true
		p.Visibility = "private"
		st.Private = append(st.Private, p)
	}
	privRows.Close()

	_ = svcCtx.DB.QueryRowContext(r.Context(), `
		SELECT count(*) FROM dm_messages WHERE recipient_id = $1::uuid AND read_at IS NULL`, uid).Scan(&st.Unread)

	msgRows, err := svcCtx.DB.QueryContext(r.Context(), `
		SELECT id::text, sender_id::text, recipient_id::text, body, COALESCE(opportunity_id::text,''), created_at
		FROM dm_messages
		WHERE sender_id = $1::uuid OR recipient_id = $1::uuid
		ORDER BY created_at ASC
		LIMIT 1000`, uid)
	if err != nil {
		return nil, nil, err
	}
	for msgRows.Next() {
		var item dmItem
		var sender, recipient, job string
		var created time.Time
		if err := msgRows.Scan(&item.ID, &sender, &recipient, &item.Text, &job, &created); err != nil {
			msgRows.Close()
			return nil, nil, err
		}
		peer := sender
		if sender == uid {
			peer = recipient
			item.Mine = true
		}
		item.From = sender
		item.Job = job
		item.Time = created.In(time.FixedZone("CST", 8*3600)).Format("15:04")
		if time.Since(created) > 24*time.Hour {
			item.Time = relTime(created)
		}
		item.Stamp = created.UnixMilli()
		st.Threads[peer] = append(st.Threads[peer], item)
	}
	msgRows.Close()
	return me, st, nil
}
