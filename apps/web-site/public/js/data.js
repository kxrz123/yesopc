const tokenKey = 'yesopc.token'
const draftKey = 'yesopc.drafts'
const guest = {
  loggedIn: false, userId: '', username: '', unread: 0,
  following: [], saved: [], liked: [], replies: {}, private: [],
  drafts: {}, preferences: {open: true, quiet: false, personal: false},
  threads: {}
}
let state = {...guest}
let people = []
let posts = []
let projects = []
let jobs = []
let articles = []
let threads = {}
let rankings = []
let communityReady = false
let communityError = ''

try { state.drafts = JSON.parse(localStorage.getItem(draftKey) || '{}') || {} } catch { state.drafts = {} }

function persist() {
  try { localStorage.setItem(draftKey, JSON.stringify(state.drafts || {})) }
  catch { toast('浏览器未开放存储，当前操作仅在本页有效') }
}

function token() {
  try { return localStorage.getItem(tokenKey) || '' } catch { return '' }
}

function setToken(value) {
  try {
    if (value) localStorage.setItem(tokenKey, value)
    else localStorage.removeItem(tokenKey)
  } catch {}
}

function sameId(a, b) { return String(a ?? '') === String(b ?? '') }
function hasId(list, id) { return (list || []).some(item => sameId(item, id)) }

function personOf(id) {
  return people.find(p => sameId(p.id, id)) || {
    id, name: '创业者', role: '创业者', city: '', bio: '', skills: [],
    stage: '起步期', followers: 0, avatar: 1, open: true
  }
}

function projectOf(id) {
  return projects.find(p => sameId(p.id, id))
}

async function api(path, {method = 'GET', body, auth = true} = {}) {
  const headers = {'Content-Type': 'application/json'}
  if (auth && token()) headers.Authorization = 'Bearer ' + token()
  const res = await fetch(path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body)
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || '请求失败')
  return data
}

function applyCommunity(data) {
  people = Array.isArray(data.people) ? data.people : []
  posts = Array.isArray(data.posts) ? data.posts : []
  projects = Array.isArray(data.projects) ? data.projects : []
  jobs = Array.isArray(data.opportunities) ? data.opportunities : []
  articles = Array.isArray(data.articles) ? data.articles : []
  threads = data.threads && typeof data.threads === 'object' ? data.threads : {}
  rankings = Array.isArray(data.rankings) ? data.rankings : []
  const drafts = state.drafts || {}
  if (data.me) {
    state = {
      ...guest, drafts,
      loggedIn: true,
      userId: data.me.id,
      username: data.me.username || '',
      unread: data.state?.unread || 0,
      following: (data.state?.following || []).map(String),
      saved: (data.state?.saved || []).map(String),
      liked: (data.state?.liked || []).map(String),
      private: data.state?.private || [],
      preferences: {...guest.preferences, ...(data.state?.preferences || {})},
      threads: data.state?.threads || {}
    }
    const mine = people.find(p => sameId(p.id, data.me.id))
    if (mine) Object.assign(mine, data.me)
    else people.unshift(data.me)
  } else {
    state = {...guest, drafts, threads: {}}
  }
}

async function loadCommunity() {
  try {
    applyCommunity(await api('/api/v1/community'))
    communityError = ''
  } catch (err) {
    communityError = err.message || '暂时连不上服务器'
  } finally {
    communityReady = true
  }
}

async function loginUser(username, password) {
  const data = await api('/api/v1/auth/login', {
    method: 'POST', body: {username, password}, auth: false
  })
  setToken(data.token)
  await loadCommunity()
}

async function registerUser(username, password) {
  await api('/api/v1/auth/register', {
    method: 'POST', body: {username, password}, auth: false
  })
  await loginUser(username, password)
}

async function logoutUser() {
  try { if (token()) await api('/api/v1/auth/logout', {method: 'POST'}) } catch {}
  setToken('')
  await loadCommunity()
}

async function refreshAndRender() {
  await loadCommunity()
  render()
}

async function toggleFollow(id) {
  id = String(id)
  const on = hasId(state.following, id)
  const person = personOf(id)
  state.following = on ? state.following.filter(item => !sameId(item, id)) : [id, ...state.following]
  person.followers = Math.max(0, Number(person.followers || 0) + (on ? -1 : 1))
  render()
  try {
    if (on) await api('/api/v1/follows?user_id=' + encodeURIComponent(id), {method: 'DELETE'})
    else await api('/api/v1/follows', {method: 'POST', body: {user_id: id}})
    toast(on ? '已取消关注' : '已关注 ' + person.name)
  } catch (err) {
    await refreshAndRender()
    toast(err.message)
  }
}

async function toggleSave(key) {
  const [type, id] = String(key).split('/')
  const on = hasId(state.saved, key)
  state.saved = on ? state.saved.filter(item => item !== key) : [key, ...state.saved]
  render()
  try {
    if (on) await api('/api/v1/saves?type=' + encodeURIComponent(type) + '&id=' + encodeURIComponent(id), {method: 'DELETE'})
    else await api('/api/v1/saves', {method: 'POST', body: {type, id}})
    toast(on ? '已取消收藏' : '已加入我的收藏')
  } catch (err) {
    await refreshAndRender()
    toast(err.message)
  }
}

async function toggleLike(id) {
  id = String(id)
  const post = posts.find(item => sameId(item.id, id))
  const on = hasId(state.liked, id)
  state.liked = on ? state.liked.filter(item => !sameId(item, id)) : [id, ...state.liked]
  if (post) post.likes = Math.max(0, Number(post.likes || 0) + (on ? -1 : 1))
  render()
  try {
    await api('/api/v1/likes', {method: 'POST', body: {note_id: id}})
  } catch (err) {
    await refreshAndRender()
    toast(err.message)
  }
}

function textToHtml(text) {
  return String(text || '').split(/\n\n+/).map(block => {
    const safe = esc(block).replace(/\n/g, '<br>')
    return block.startsWith('## ') ? `<h2>${esc(block.slice(3))}</h2>` : `<p>${safe}</p>`
  }).join('')
}
