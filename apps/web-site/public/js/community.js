// Community views use the same records as the catalogues and the personal space.
const feedUI={tab:'推荐',sort:'最新发布',tag:'',guide:'全部',search:'全部'}
const sprout=`<svg width="22" height="22" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
<path fill="#174A47" d="M1 4h5v1h2v1h1V4h2V3h4v5h-1v1h-2v1H9v3H7v-3H4V9H2V8H1z"/>
<path fill="#5AB65A" d="M2 5h4v1h1v1h1v2H4V8H3V7H2zm8 0h1V4h3v3h-1v1h-2v1H9V6h1z"/>
<path fill="#C0EB5A" d="M2 5h3v1H2zm9-1h3v1h-3z"/><path fill="#95522b" d="M5 12h6v1h2v1H3v-1h2z"/><path fill="#E89F56" d="M6 12h4v1H6z"/>
</svg>`
const linkTo=(r,copy,cls='')=>`<a class="${cls}" href="#${r}">${copy}</a>`
const backLine=label=>`<div class="crumb"><button data-back>${icon('arrow-left',17)}返回</button><span>/</span>${label}</div>`
const moreLink=(route,txt='查看全部')=>linkTo(route,txt+icon('chevron-right',15),'more')
const shareBtn=path=>`<button class="icon-btn" data-share="${path}" aria-label="分享" title="分享">${icon('share-2',18)}</button>`
const who=id=>isSelf(id)?'me':'person/'+id
function hero() {
  return `<section class="welcome">
    <div class="scene"></div><div class="welcome-copy">
      <p class="eyebrow">${sprout}一人公司创业者社区</p>
      <h1>一个人创业，<em>也有同行者</em></h1>
      <p class="subhead">分享创业进展，展示你的项目，遇见愿意一起做事的人。</p>
      <div class="hero-actions">${linkTo('people','认识创业者'+icon('arrow-right',17),'btn primary')}${linkTo('market',icon('box',17)+'逛项目市场','btn')}</div>
    </div></section>`
}
const quickItems=[
  ['people','users','创业者','看看谁在做什么'],['market','box','项目市场','试试社区新产品'],
  ['opportunities','briefcase-business','机会广场','寻找合作和工作'],['rank','trophy','工具榜','比较工具和成本']
]
function quickbar() {
  return `<div class="quick">${quickItems.map(([r,i,t])=>linkTo(r,`<b>${icon(i,22)}</b>${t}`)).join('')}</div>`
}
function side(title,mark,route,body) {
  return `<section class="panel side"><div class="side-head"><h2>${icon(mark,20)}${title}</h2>${moreLink(route)}</div>${body}</section>`
}
function weekly() {
  const hot=projects.slice().sort((a,b)=>b.likes-a.likes).slice(0,4)
  return side('本周热门项目','flame','market',hot.map((p,i)=>
    linkTo('project/'+p.id,`<span class="rank-no">${i+1}</span>${logo(p.id,38)}<div><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></div><span class="votes">${icon('heart',13)}${p.likes}</span>`,'trend')).join('')||'<p class="feed-end">还没有项目</p>')
}
function makers() {
  const list=people.filter(p=>!isSelf(p.id)).slice(0,3)
  return side('认识创业者','users','people',list.map(p=>
    `<div class="maker">${linkTo(who(p.id),avatar(p.id,40)+`<div><b>${esc(p.name)}</b><small>${esc(p.role)} · ${esc(p.city)}</small></div>`)}${followBtn(p.id)}</div>`
  ).join('')||'<p class="feed-end">还没有创业者名片</p>')
}
function openJobs(){
  return side('最新机会','briefcase','opportunities',jobs.slice(0,3).map(j=>linkTo('opportunity/'+j.id,`<b>${esc(j.title)}</b><small>${esc(j.kind)} · ${esc(j.city)} · ${esc(j.pay)}</small>`,'job')).join('')||'<p class="feed-end">还没有机会</p>')
}
function writer(id,time,tag) {
  const p=personOf(id)
  return `<div class="writer">${linkTo(who(id),avatar(id,mobile()?37:42)+`<div><b>${esc(p.name)}</b><small>${esc(p.role)} · ${esc(time)}</small></div>`)}${tag?`<button class="topic" data-topic="${esc(tag)}"># ${esc(tag)}</button>`:''}<span class="spacer"></span>${followBtn(id)}</div>`
}
function soundCard(){
  const bars=Array.from({length:62},(_,i)=>{
    let h=8+Math.round(37*Math.abs(Math.sin(i*.91)*Math.cos(i*.15))+8*Math.sin(.48*i))
    return `<i style="height:${Math.max(5,h)}px"></i>`
  }).join('')
  return `<a class="sound" href="#project/1" aria-label="查看 FlowNote 项目">
    <div class="sound-bg" aria-hidden="true"></div>
    <div class="sound-copy"><div>${logo(1,43)}FlowNote</div><p>说完，纪要就写好了。</p></div>
    <div class="recording"><div class="rec-title"><span>${icon('mic',15)}</span>产品周会<span class="length">24:16</span></div>
      <div class="wave">${bars}</div><div class="rec-foot">${icon('sparkles',14)}已整理 3 项待办<span class="spacer"></span>${icon('circle-check',15)}</div></div>
    </a>`
}
function projectFoot(id) {
  const p=by(projects,id)
  if (!p) return ''
  return linkTo('project/'+id,logo(id,34)+`<strong>${esc(p.name)}</strong><span>${esc(p.desc)}</span>${icon('arrow-up-right',16)}`,'linked-product')
}
function note(p,detail=false) {
  const liked=state.loggedIn&&hasId(state.liked,p.id)
  return `<article class="note">
    ${writer(p.author,p.time,p.tag)}
    <div class="post-pad">
      <a class="note-body" href="#post/${p.id}">${p.title?`<h2>${esc(p.title)}</h2>`:''}<p>${esc(p.text)}</p></a>
      ${p.project?projectFoot(p.project):''}
      <div class="note-tools">
        <button class="like" data-like="${esc(p.id)}" aria-pressed="${liked}" aria-label="${liked?'取消喜欢':'喜欢'}">${icon('heart',18)}${p.likes}</button>
        <button ${detail?'data-discuss':'data-go="post/'+p.id+'"'} aria-label="查看讨论">${icon('message-circle',18)}${p.comments}</button>
        <span class="spacer"></span>${saveBtn('post',p.id)}${shareBtn('post/'+p.id)}
      </div>
    </div></article>`
}
function feed() {
  const tabs=['推荐','关注','产品发布','找搭档']
  const {tab,tag,sort}=feedUI
  const data = posts.filter(p=>tag?p.tag===tag:tab==='关注'?state.loggedIn&&hasId(state.following,p.author):tab==='推荐'||p.tag===tab)
  if (sort==='最多讨论') data.sort((a,b)=>b.comments-a.comments)
  return `<section class="panel feed" id="feed"><div class="feed-head">
    <div class="feed-tabs">${tabs.map(t=>`<button aria-pressed="${!tag&&tab===t}" data-tab="${t}">${t}</button>`).join('')}</div>
    <label class="sort">${icon('arrow-up-down',14)}<select aria-label="动态排序" data-sort>${['最新发布','最多讨论'].map(t=>`<option ${t===sort?'selected':''}>${t}</option>`).join('')}</select></label></div>
    ${tag?`<button class="topic active-topic" data-tab="推荐"># ${tag} ${icon('x',14)}</button>`:''}
    ${data.map(p=>note(p)).join('')||empty('users','还没有相关动态','关注你感兴趣的创业者，回来看看他们的新进展。','people','认识创业者')}
    ${data.length?'<p class="feed-end">已看完当前动态</p>':''}</section>`
}
function homeView(){
  return `${hero()}${quickbar()}<div class="layout">${feed()}<aside class="rail">${weekly()}${makers()}${openJobs()}</aside></div>`
}
function empty(i,h,p,r,cta) {
  return `<div class="empty"><span>${icon(i,26)}</span><h2>${h}</h2><p>${p}</p>${r?linkTo(r,cta,'btn'):''}</div>`
}
function missing(){
  return `<section class="panel">${empty('eye-off','暂时无法查看','这条内容可能已移除，或只对发布者开放。','home','返回首页')}</section>`
}
function singlePost(id) {
  const p=by(posts,id)
  if (!p) return missing()
  const replies=threads[id]||[]
  return `${backLine('动态详情')}<div class="layout"><section class="panel discussion">${note(p,true)}
    <div class="reply-list"><h2>精选讨论 <span>${replies.length}</span></h2>
    <form id="reply" data-id="${esc(p.id)}">${state.loggedIn?avatar(state.userId,35):''}<input maxlength="500" aria-label="你的回复" placeholder="写下你的想法…" required name="text"><button class="btn primary small">回复</button></form>
    ${replies.map(([user,text])=>`<article>${linkTo(who(user),avatar(user,34))}<div>${linkTo(who(user),esc(personOf(user).name))}<p>${esc(text)}</p></div></article>`).join('')||'<p class="feed-end">还没有精选回复，说说你的想法吧。</p>'}</div>
    </section><aside class="rail">${p.project?weekly():makers()}${openJobs()}</aside></div>`
}
function discovery() {
  return `<div class="page-title"><h1>发现</h1>${linkTo('search',icon('search',18)+'搜索','btn small')}</div>
  <div class="portals">${quickItems.map(([r,i,t,desc])=>linkTo(r,`<b>${icon(i,22)}</b><div><strong>${t}</strong><small>${desc}</small></div>${icon('chevron-right',17)}`,'panel')).join('')}</div>
  <div class="discovery-grid">${weekly()}${openJobs()}${makers()}</div>`
}
function guide() {
  const tags=['全部',...new Set(articles.map(a=>a.tag).filter(Boolean))]
  const top=articles[0]
  const rows=articles.filter((a,i)=>feedUI.guide==='全部'?i!==0:a.tag===feedUI.guide)
  return `<div class="page-title"><h1>创业指南</h1>${linkTo('publish/article',icon('pen-line',16)+'写文章','btn small')}</div>
  <div class="layout"><div class="reading">
    ${feedUI.guide==='全部'&&top?linkTo('article/'+top.id,`<img alt="海边的独立工作室" src="assets/studio.webp"><div><span>编辑精选</span><h2>${esc(top.title)}</h2><p>${esc(top.desc)}</p></div>`,'cover-story panel'):''}
    <section class="panel guide-list"><div class="feed-tabs">${tags.map(t=>`<button aria-pressed="${t===feedUI.guide}" data-guide="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    ${rows.map(a=>`<article>${linkTo('article/'+a.id,`<small>${esc(a.tag)}　·　${esc(a.time)}</small><h2>${esc(a.title)}</h2><p>${esc(a.desc)}</p>`)}${saveBtn('article',a.id)}</article>`).join('')||(articles.length?'':'<div class="empty"><span></span><h2>还没有指南文章</h2><p>登录后可以写下第一篇实践经验。</p></div>')}</section></div>
    <aside class="rail">${makers()}${weekly()}</aside></div>`
}
function articleView(id) {
  const a=by(articles,id)
  if (!a) return missing()
  return `${backLine('创业指南')}<div class="layout"><article class="panel story"><div class="story-head"><span>${esc(a.tag)}</span>${saveBtn('article',a.id)}${shareBtn('article/'+a.id)}</div>
  <h1>${esc(a.title)}</h1>${writer(a.author,a.time)}${articles[0]&&sameId(articles[0].id,a.id)?'<img src="assets/studio.webp" class="story-img" alt="海边的独立工作室">':''}
  ${String(a.body||'').split(/\n\n+/).map(s=>s.startsWith('## ')?`<h2>${esc(s.slice(3))}</h2>`:`<p>${esc(s)}</p>`).join('')}
  <div class="story-end">${linkTo('guide',icon('arrow-left',16)+'继续读指南','more')}${linkTo('saved','我的收藏'+icon('chevron-right',16),'more')}</div></article>
  <aside class="rail">${side('延伸阅读','book-open','guide',articles.filter(i=>i.id!==a.id).slice(0,3).map(i=>linkTo('article/'+i.id,`<b>${i.title}</b><small>${i.tag} · ${i.time}</small>`,'job')).join(''))}${makers()}</aside></div>`
}
function searchView(param) {
  let q=''
  try{q=decodeURIComponent(param).trim().slice(0,80)}catch{}
  const groups = [
    ['创业者',people,'person','role'],['项目',projects,'project','desc'],['机会',jobs,'opportunity','pay'],
    ['动态',posts,'post','tag'],['指南',articles,'article','desc']
  ]
  let total=0
  const filter=feedUI.search
  const results=groups.map(([name,items,route,meta])=>{
    if(filter!=='全部'&&filter!==name)return ''
    const matches=items.filter(x=>[x.name,x.title,x.role,x.city,x.bio,x.text,x.body,x.desc,x.tag,...(x.skills||[]),...(x.tags||[])].join(' ').toLowerCase().includes(q.toLowerCase()))
    total+=matches.length
    return matches.length?`<h2>${name} <span>${matches.length}</span></h2>${matches.map(x=>linkTo(route==='person'?who(x.id):route+'/'+x.id,`${route==='person'?avatar(x.id,40):route==='project'?logo(x.id,40):avatar(x.author,40)}
    <div><b>${x.name||x.title||x.text}</b><small>${x[meta]}</small></div>${icon('chevron-right',18)}`,'result')).join('')}`:''
  }).join('')
  const trending=`<div class="trending"><h2>热门搜索</h2>${['AI 应用','FlowNote','杭州','远程','产品出海','时间','设计'].map(t=>linkTo('search/'+encodeURIComponent(t),t,'tag')).join('')}</div>`
  return `<div class="find">${backLine('全站搜索')}<section class="panel">
    <form id="find" role="search">${icon('search',21)}<input id="query" type="search" name="q" placeholder="搜索创业者、项目、动态…" autocomplete="off" maxlength="80" value="${esc(q)}" aria-label="关键词"><button class="btn primary">搜索</button></form>
    ${!q?trending:`<div class="feed-tabs">${['全部',...groups.map(g=>g[0])].map(t=>`<button data-result="${t}" aria-pressed="${filter===t}">${t}</button>`).join('')}</div>
      ${total?results:empty('search','没有搜到相关内容','换一个关键词，或试试搜索项目名、城市和技能。','search','查看热门搜索')}`}</section></div>`
}
function statesView(id) {
  const modes={loading:'加载中',empty:'空内容',offline:'网络错误',private:'不可见',guest:'未登录',success:'发布成功'}
  const scenes={
    loading:`<div class="skeleton" aria-label="正在加载">${'<div><i></i><b></b><b></b><b></b></div>'.repeat(3)}</div>`,
    empty:empty('bookmark','你还没有收藏','在项目或文章旁点击书签，就可以在这里找到它。','guide','读创业指南'),
    offline:empty('wifi-off','暂时连不上网络','请检查网络后重试，已经输入的内容会保留在本机。','home','重新加载'),
    private:empty('lock-keyhole','这条动态仅作者可见','你可以继续浏览其他公开动态。','home','浏览社区'),
    guest:empty('circle-user-round','登录后继续','登录即可关注创业者、保存项目和发起合作。','login','登录或注册'),
    success:empty('circle-check','动态已发布','现在可以到个人主页查看你的内容。','me','查看我的主页')
  }
  const mode=Object.hasOwn(modes,id)?id:'loading'
  return `<div class="find">${backLine('系统状态预览')}<div class="panel"><div class="feed-tabs">${Object.entries(modes).map(([k,v])=>`<button data-go="states/${k}" aria-pressed="${k===mode}">${v}</button>`).join('')}</div>${scenes[mode]}</div></div>`
}
function communityPage(route,id){
  switch(route){
    case 'home':return homeView()
    case 'post':return singlePost(id)
    case 'discover':return discovery()
    case 'guide':return guide()
    case 'article':return articleView(id)
    case 'search':return searchView(id)
    case 'states':return statesView(id)
    default:return missing()
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('button')
  if(!el)return
  const d=el.dataset
  if(d.discuss!==undefined) return elem('#reply input')?.focus()
  if (d.topic) {
    feedUI.tag=d.topic
    if (document.body.dataset.page!=='home') {go('home');return}
  } else if(d.tab) {feedUI.tag='';feedUI.tab=d.tab}
  else if(d.guide) feedUI.guide=d.guide
  else if(d.result) feedUI.search=d.result
  else return
  render()
  if(d.guide) elem('.guide-list').scrollIntoView({block:'start'})
  if(d.topic||d.tab) elem('#feed').scrollIntoView({block:'nearest'})
})
document.addEventListener('change',e=>{
  if (e.target.matches('[data-sort]')) {feedUI.sort=e.target.value;render()}
})
document.addEventListener('submit',e=>{
  if(e.target.id==='find'){
    e.preventDefault()
    feedUI.search='全部'
    go('search',encodeURIComponent(e.target.elements.q.value.trim()))
  } else if (e.target.id==='reply'){
    e.preventDefault()
    if (!state.loggedIn)return go('login')
    const id=e.target.dataset.id,text=e.target.elements.text.value.trim()
    if(!text)return toast('写下想法再回复吧')
    api('/api/v1/comments',{method:'POST',body:{note_id:id,text}}).then(async()=>{
      await loadCommunity(); render(); toast('回复已发布')
    }).catch(err=>toast(err.message))
  }
})
