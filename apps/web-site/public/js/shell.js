const main = document.getElementById('main')
const narrow = matchMedia('(max-width: 760px)')
const framed = parent !== window
const mobile = () => narrow.matches
const titles = {
  home:'首页',discover:'发现',people:'创业者',person:'创业者主页',market:'项目市场',project:'项目详情',
  opportunities:'机会广场',opportunity:'机会详情',guide:'创业指南',article:'阅读指南',rank:'榜单',
  search:'搜索',post:'动态详情',publish:'发布',me:'我的',edit:'编辑名片',saved:'收藏',following:'关注',
  messages:'消息',chat:'私信',login:'登录与注册',settings:'设置',states:'界面状态'
}
const webNav = ['home','people','market','opportunities','guide','rank']
const mobileNav = [['home','house'],['discover','compass'],['publish','plus'],['guide','book-open'],['me','user-round']]
const sections = {person:'people',project:'market',opportunity:'opportunities',article:'guide',post:'home',chat:'messages',saved:'me',following:'me',edit:'me',settings:'me'}
const returnRoutes = {publish:'home',messages:'home',login:'home',search:'home',me:'home',rank:'discover',...sections}
const directory = ['people','person','market','project','opportunity','opportunities','rank']
const studio = ['publish','me','edit','saved','following','messages','chat','login','settings']
const by = (list,id) => list.find(x=>String(x.id)===String(id))
const elem = selector => document.querySelector(selector)
function esc(value) {
  return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}
function avatarIndexOf(id) {
  const user = personOf(id)
  return user.avatar>=1 && user.avatar<=8 ? user.avatar : 1
}
function avatar(id,size=40) {
  const user=personOf(id)
  return `<img alt="${esc(user.name)}" class="avatar" src="assets/avatar-${avatarIndexOf(id)}.svg" width="${size}" height="${size}">`
}
function logo(id,size=44) {
  const project = projectOf(id)
  const n = project && project.logo>=1 && project.logo<=6 ? project.logo : 0
  return n ? `<img class="project-logo" alt="" src="assets/project-${n}.svg" width="${size}" height="${size}">` :
    `<span class="alt-logo" style="width:${size}px;height:${size}px">${icon('box',size/2)}</span>`
}
const isSelf = id => state.loggedIn && sameId(id, state.userId)
function followBtn(id) {
  if (isSelf(id)) return ''
  const on = state.loggedIn && hasId(state.following, id)
  return `<button class="btn small follow" data-follow="${esc(id)}" aria-pressed="${on}">${icon(on?'check':'plus',14)}${on?'已关注':'关注'}</button>`
}
function saveBtn(kind,id) {
  const key = kind+'/'+id, on = state.loggedIn && hasId(state.saved, key)
  const label=on?'取消收藏':'收藏'
  return `<button class="icon-btn save" data-save="${key}" aria-pressed="${on}" aria-label="${label}" title="${label}">${icon('bookmark',19)}</button>`
}
const brand=`<a class="brand" href="#home" aria-label="YesOPC 首页"><img src="assets/brand.jpg" width="34" height="34" alt="">YesOPC</a>`
function header(route) {
  const key=sections[route]||route
  const nav=webNav.map(r=>`<a href="#${r}" ${key===r?'aria-current="page"':''}>${titles[r]}</a>`).join('')
  const unread=state.loggedIn && state.unread>0 && !state.preferences?.quiet
  const search=`<a href="#search" class="search-link" aria-label="搜索">${icon('search',19)}<span>搜索人、项目、动态</span><kbd>/</kbd></a>`
  const messages=`<a href="#messages" class="icon-btn inbox ${unread?'has-new':''}" aria-label="消息${unread?'，有未读消息':''}">${icon('bell',21)}</a>`
  const me=state.loggedIn ? `<a class="mycard" href="#me" aria-label="我的主页">${avatar(state.userId,35)}</a>` : '<a class="btn small" href="#login">登录</a>'
  return `<div class="bound top-inner">${brand}<nav aria-label="网站导航">${nav}</nav>
    <div class="top-actions">${search}${messages}<a href="#publish" class="btn primary top-publish">${icon('plus',17)}发布</a>${me}</div></div>`
}
function footer(route,path) {
  let key = sections[route]||route
  if (['rank','market','people','opportunities','search'].includes(key)) key='discover'
  return `<div class="site-foot bound"><span>© 2026 YesOPC · 一人公司创业者社区 · <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">蜀ICP备19006043号</a></span>
    <a href="#guide">创业指南</a><a href="#states">界面状态</a></div>
    <nav class="tab-bar" aria-label="应用导航">${mobileNav.map(([r,i])=>`<a href="#${r}" class="tab-${r}" ${r===key?'aria-current="page"':''} aria-label="${titles[r]}">
      ${r==='publish'?`<b>${icon(i,25)}</b>`:icon(i,22)+titles[r]}</a>`).join('')}</nav>`
}
let toastTimer
function toast(message) {
  const box=elem('#toast')
  box.textContent=message; box.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>box.hidden=true,2400)
}
function go(route,id) {
  const dest=route+(id!==undefined && id!==''?'/'+id:'')
  if (location.hash==='#'+dest) {window.scrollTo(0,0); render()}
  else location.hash=dest
}
let current='', depth=0
const scrolls=new Map()
function back() {
  if (depth>0 && history.length>1) {history.back();return}
  go(returnRoutes[current.split('/')[0]]||'home')
}
function loadingView() {
  return `<div class="skeleton" aria-label="正在加载">${'<div><i></i><b></b><b></b><b></b></div>'.repeat(3)}</div>`
}
function render(navigating=false) {
  if (!communityReady) {
    elem('#top').innerHTML=header('home')
    main.innerHTML=loadingView()
    elem('#bottom').innerHTML=footer('home','home')
    return
  }
  if (communityError) {
    elem('#top').innerHTML=header('home')
    main.innerHTML=`<section class="panel">${empty('wifi-off','暂时连不上社区数据',communityError,'home','重新加载')}</section>`
    elem('#bottom').innerHTML=footer('home','home')
    return
  }
  const raw=location.hash.slice(1)||'home'
  const [route,...parts] = raw.split('/'), id=parts.join('/')
  const before=scrollY
  const title=Object.hasOwn(titles,route)?titles[route]:'未找到页面'
  document.title=title+' · YesOPC'
  const page = studio.includes(route) && !state.loggedIn ? 'login' : route
  document.body.dataset.page=route
  document.body.toggleAttribute('data-inner', ['post','person','project','opportunity','article','search','publish','edit','saved','following','messages','chat','settings','login','states'].includes(page))
  const content = directory.includes(route) ? discoverPage(route,id) :
    studio.includes(route) ? studioPage(route,id) : communityPage(route,id)
  elem('#top').innerHTML=header(route)
  const leaveLogin=page==='login'?'<a class="page-return" href="#home">'+icon('arrow-left',18)+'先逛逛社区</a>':''
  main.innerHTML=leaveLogin+content
  elem('#bottom').innerHTML=footer(route,raw)
  if (navigating) {
    if (current) scrolls.set(current,before)
    if (history.state?.yesDepth!==undefined) depth=history.state.yesDepth
    else {
      if (current) depth++
      history.replaceState({yesDepth:depth},'')
    }
    current=raw
    const dest=scrolls.get(raw)||0
    window.scrollTo(0,dest)
    if (route==='search') elem('#query')?.focus({preventScroll:true})
    if (framed) parent.postMessage({type:'yesopc-route',path:raw,title},'*')
  } else window.scrollTo(0,before)
}
function shareDialog(path) {
  const dlg=elem('#share')
  const url=location.href.split('#')[0]+'#'+path
  dlg.innerHTML=`<form method="dialog"><h2>分享链接</h2><p>复制后发给同伴，对方打开即可看到同一页。</p>
    <input readonly aria-label="分享地址" value="${esc(url)}"><div><button class="btn">关闭</button>
    <button class="btn primary" type="button" data-copy>${icon('copy',16)}复制链接</button></div></form>`
  dlg.showModal()
  dlg.querySelector('[data-copy]').onclick=async()=>{
    try {await navigator.clipboard.writeText(url);dlg.close();toast('链接已复制')}
    catch {const input=dlg.querySelector('input');input.focus();input.select();dlg.querySelector('p').textContent='链接已选中，请用系统复制功能复制。'}
  }
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button,a')
  if (!btn) return
  const d=btn.dataset
  if (btn.classList.contains('skip')) {e.preventDefault();main.focus();return}
  if (d.go) return go(d.go)
  if (d.back!==undefined) return back()
  if (d.share) return shareDialog(d.share)
  if (!state.loggedIn && (d.follow||d.save||d.like)) return go('login')
  if (d.follow) { toggleFollow(d.follow); return }
  if (d.save) { toggleSave(d.save); return }
  if (d.like) { toggleLike(d.like); return }
})
document.addEventListener('keydown',e=>{
  if (e.key==='/' && !e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.target.closest('input,textarea,select,dialog,[contenteditable]')) {
    e.preventDefault();go('search');elem('#query')?.focus()
  }
})
history.scrollRestoration='manual'
window.addEventListener('hashchange',()=>render(true))
narrow.addEventListener('change',()=>render())
window.addEventListener('pageshow',e=>{if (e.persisted) render()})
if (framed) window.addEventListener('message',e=>{
  if(e.source===parent && e.data?.type==='yesopc-open' && typeof e.data.path==='string') go(e.data.path)
})
async function boot() {
  render(true)
  await loadCommunity()
  render(true)
}
boot()
window.addEventListener('online', () => { loadCommunity().then(() => render()) })
