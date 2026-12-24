(() => {
  'use strict';

  const kinds = {
    post: ['动态', 'message-circle', '分享进展、问题或一个小发现。', '今天你的项目有什么新进展？'],
    article: ['文章', 'file-text', '把一次实践写成可复用的经验。', '从你遇到的具体问题写起…'],
    project: ['项目', 'box', '介绍你在做的产品，找到第一批用户。', '谁会用它？它怎么解决问题？你想收到哪些反馈？'],
    opportunity: ['机会', 'briefcase', '写清交付内容、时间和报酬。', '你正在做什么？希望对方如何参与？']
  };
  const asText = s => String(s ?? '').replace(/&(amp|lt|gt|quot|#39|#x27);/g,
    (_, key) => ({amp:'&', lt:'<', gt:'>', quot:'"', '#39':"'", '#x27':"'"}[key]));
  const byId = (arr, id) => arr.find(i => sameId(i.id, id));
  const member = () => personOf(state.userId);
  const lists = () => ({post:posts, article:articles, project:projects, opportunity:jobs});
  const allMine = () => Object.entries(lists()).flatMap(([type, list]) => list
    .filter(i => sameId(i.author, state.userId) && !i.private).map(item => ({type,item})));
  const fresh = value => Object.prototype.hasOwnProperty.call(kinds, value) ? value : 'post';
  const glyph = name => `<span class="st-glyph">${icon(name,21)}</span>`;
  const to = (target, label, style='st-btn') => `<a class="${style}" href="#${target}">${label}</a>`;
  const button = (action, label, style='st-btn') => `<button type="button" class="${style}" data-st="${action}">${label}</button>`;
  const head = (title, action='', showBack=true) => `<div class="st-head"><div class="st-row">
    ${showBack ? `<button type="button" class="st-back" data-st="back" aria-label="返回">${icon('arrow-left',20)}</button>` : ''}
    <h1>${title}</h1></div>${action}</div>`;
  const empty = (symbol, title, subtitle, next, action) => `<div class="st-empty">${icon(symbol,30)}<h3>${title}</h3>
    <p class="st-muted">${subtitle}</p>${to(next, action + icon('arrow-right',15), 'st-text')}</div>`;
  const tabs = (items, current) => `<div class="st-tabs">${items.map(([id, name]) =>
    `<a class="st-tab" href="#${id}" aria-current="${current === id ? 'page' : 'false'}">${name}</a>`).join('')}</div>`;
  const input = (label, name, value, placeholder, max=60, attrs='required') => `<label>${label}
    <input name="${name}" value="${esc(value || '')}" placeholder="${placeholder}" maxlength="${max}" ${attrs}></label>`;
  const select = (label, name, opts, current) => `<label>${label}<select name="${name}">
    ${opts.map(option => `<option ${current === option ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select></label>`;
  const pills = values => `<div class="st-row st-wrap st-pills">${values.map(value => `<span class="st-tag">${value}</span>`).join('')}</div>`;
  const tokens = str => [...new Set((str || '').split(/[，、,\n]+/).map(s=>s.trim()).filter(Boolean))].slice(0,5).map(esc);
  const myName = () => avatar(state.userId,36) + `<div class="st-grow"><strong>${esc(member().name)}</strong><div class="st-muted">${esc(member().role)}</div></div>`;
  const textTime = () => new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
  const reveal = () => {
    const target = document.querySelector('.st-conversation');
    if (target) target.scrollTop = target.scrollHeight;
  };
  const unique = values => [...new Set(values.filter(Boolean))];

  function initialize() {
    state.drafts ||= {};
    state.preferences ||= {open:true, quiet:false, personal:false};
    state.threads ||= {};
  }

  function entry(type, item, saved=false) {
    const title = item.title || item.name || item.text;
    const detail = [kinds[type][0], personOf(item.author).name, item.time || item.stage].filter(Boolean).join(' · ');
    const href = type === 'post' ? 'post/' + item.id : type + '/' + item.id;
    return `<div class="st-entry">
      ${type === 'project' ? logo(item.id,42) : glyph(kinds[type][1])}
      <a href="#${href}" class="st-grow"><h3 class="st-snippet">${esc(title)}</h3>
        <p class="st-muted st-snippet">${esc(detail)}</p></a>
      ${saved ? saveBtn(type,item.id) : icon('chevron-right',18)}
    </div>`;
  }

  function library(isSaved) {
    const rows = isSaved ? state.saved.map(key => {
      const [type, id] = key.split('/');
      const item = lists()[type]?.find?.(i => sameId(i.id, id));
      return item ? entry(type,item,true) : '';
    }) : state.following.map(id => {
      const person = byId(people,id);
      return !person ? '' : `<div class="st-entry">
        <a class="st-jump st-grow" href="#person/${id}">${avatar(id,46)}<div class="st-grow">
          <h3>${esc(person.name)}</h3><p class="st-muted st-snippet">${esc(person.role)} · ${esc(person.city)}</p>
        </div></a>${followBtn(id)}</div>`;
    });
    const title = isSaved ? '我的收藏' : '我的关注';
    return `<div class="st-center">${head(title, to('me','个人中心','st-text'))}
      <section class="st-panel">${tabs([['saved','收藏'],['following','关注']],isSaved?'saved':'following')}
        ${rows.join('') || (isSaved ? empty('bookmark','还没有收藏','点击书签，稍后再读。','guide','浏览创业指南') :
          empty('users','还没有关注创业者','找到在做相似事情的人。','people','去认识创业者'))}
      </section></div>`;
  }

  function space(id) {
    const me = member();
    const mine = allMine();
    const draftList = Object.entries(state.drafts).filter(([, draft]) => draft && (draft.body || draft.title || draft.desc));
    const count = mine.length;
    const drafts = id === 'drafts';
    const privateTab = id === 'private';
    const menu = [['bookmark','我的收藏','saved',state.saved.length], ['users','我的关注','following',state.following.length],
      ['mail','消息中心','messages',state.unread || ''], ['settings','账号设置','settings','']];
    const content = drafts ? draftList.map(([type,draft]) => `<div class="st-entry">
      ${glyph(kinds[type][1])}<a class="st-grow" href="#publish/${type}"><h3 class="st-snippet">${esc(draft.title || draft.body || draft.desc)}</h3>
      <p class="st-muted">${kinds[type][0]} · 本地草稿</p></a>${to('publish/'+type,'继续写','st-text')}</div>`).join('') ||
      empty('folder','草稿箱是空的','编辑时会自动保留各类型最近一份草稿。','publish','开始创作') :
      privateTab ? state.private.map(item => `<details class="st-private"><summary>${esc((item.text||'').slice(0,30))}${(item.text||'').length>30?'…':''}</summary>
        <div class="st-doc">${esc(item.text)}</div><p class="st-muted">仅自己可见 · ${esc(item.time)}</p></details>`).join('') ||
      empty('file-text','还没有私人记录','发布动态时选择「仅自己」，记录只对你可见。','publish/post','记录想法') :
      mine.map(({item,type}) => entry(type,item)).join('') ||
      empty('pen-line','分享你的第一步','让其他创业者了解你在做什么。','publish','发布动态');
    return `<div class="st-stack">
      <section class="st-panel st-profile">
        <div class="st-sky" aria-hidden="true"></div>
        <div class="st-card-body st-stack">
          <div class="st-row st-profile-actions"><div class="st-portrait">${avatar(state.userId,78)}</div>
            ${to('edit',icon('pen-line',16)+'编辑名片','st-btn st-end')}
            <a href="#settings" class="st-btn st-square" aria-label="设置">${icon('settings',18)}</a></div>
          <div class="st-stack st-bio">
            <div class="st-row st-wrap"><h1>${esc(me.name)}</h1>
              ${state.preferences.open ? '<span class="st-available">接受合作</span>' : ''}</div>
            <p class="st-muted st-row st-wrap">${esc(me.role)}<span class="st-row">${icon('map-pin',15)}${esc(me.city)}</span><span>${esc(me.stage)}</span></p>
            <p>${esc(me.bio)}</p>
            ${pills((me.skills||[]).map(esc))}
          </div>
          <div class="st-stats">
            ${[['me','作品',count],['following','关注',state.following.length],['saved','收藏',state.saved.length],['messages','未读',state.unread]]
              .map(([url,label,n]) => to(url,`<strong>${n}</strong><span>${label}</span>`,'st-stat')).join('')}
          </div>
        </div>
      </section>
      <div class="st-split">
        <section class="st-panel">${tabs([['me','已发布'],['me/drafts','草稿箱'],['me/private','仅自己']],drafts?'me/drafts':privateTab?'me/private':'me')}
          ${content}</section>
        <aside class="st-panel">${to('publish',icon('plus',18)+'开始创作','st-btn st-primary st-block')}
          ${menu.map(([symbol,title,url,n]) => to(url,`${icon(symbol,18)}<span class="st-grow">${title}</span><span class="st-muted">${n}</span>${icon('chevron-right',16)}`,'st-entry')).join('')}
        </aside>
      </div></div>`;
  }

  function editCard() {
    const me = member();
    const stages = ['起步期','验证期','增长期','稳定期'];
    return `<div class="st-center">${head('编辑创业名片',to('me','取消','st-text'))}
      <form class="st-panel st-stack" data-st-form="profile">
        <div class="st-row">${avatar(state.userId,56)}<div><h2>${esc(me.name)}</h2><p class="st-muted">以下资料将显示在你的公开名片上。</p></div></div>
        <div class="st-pair">${input('昵称','name',asText(me.name),'怎么称呼你',16)}
          ${input('所在城市','city',asText(me.city),'杭州',16)}</div>
        <div class="st-pair">${input('职业身份','role',asText(me.role),'如 独立开发者',22)}
          ${select('创业阶段','stage',stages,me.stage)}</div>
        <label>个人介绍<textarea name="bio" rows="4" maxlength="160" placeholder="你在做什么？希望认识怎样的人？" required>${esc(me.bio)}</textarea></label>
        ${input('擅长领域 · 用逗号分隔，最多 5 个','skills',(me.skills||[]).map(asText).join('，'),'产品设计，用户研究',54)}
        <label class="st-inline"><input type="checkbox" name="open" ${state.preferences.open?'checked':''}>在名片上显示「接受合作」</label>
        <div class="st-row st-divide"><button class="st-btn st-primary st-end">保存名片</button></div>
      </form></div>`;
  }

  function settings() {
    const options = [
      ['open','接受合作','在我的名片上展示合作意向。'],
      ['quiet','消息免打扰','消息中心仍可查看新消息，隐藏会话列表中的未读标记。'],
      ['personal','新动态默认仅自己可见','可在每次发布前单独修改。']
    ];
    return `<div class="st-center">${head('账号设置')}
      <section class="st-panel">
        <div class="st-row">${myName()}${to('edit','编辑名片','st-text')}</div>
        <div class="st-settings">${options.map(([key,title,hint]) => `<label class="st-entry st-switch">
          <span class="st-grow"><strong>${title}</strong><span class="st-muted">${hint}</span></span>
          <input type="checkbox" role="switch" data-pref="${key}" ${state.preferences[key]?'checked':''}></label>`).join('')}</div>
      </section>
      <div class="st-row st-logout"><span class="st-muted">YesOPC · ${esc(state.username || member().name)}</span>
        ${button('logout',icon('log-out',16)+'退出登录','st-btn st-danger st-end')}</div></div>`;
  }

  function login(id) {
    const join = id === 'join' || id === 'register';
    return `<div class="st-auth st-panel">
      <div class="st-auth-art"><img src="assets/islands.webp" alt=""><div>
        <img src="assets/brand.jpg" alt="" width="40" height="40"><strong>YesOPC</strong>
      </div></div>
      <form data-st-form="login" class="st-stack st-auth-form" autocomplete="off">
        ${head(join?'加入 YesOPC':'欢迎回来','',false)}
        ${tabs([['login','账号登录'],['login/join','首次注册']],join?'login/join':'login')}
        <input type="hidden" name="mode" value="${join?'join':'login'}">
        ${input('用户名','username','','字母、数字或下划线',32,'required pattern="[A-Za-z0-9_]{2,32}" title="使用 2 至 32 位字母、数字或下划线" autocomplete="username"')}
        ${input('密码','password','','至少 6 位',64,'required type="password" minlength="6" autocomplete="current-password"')}
        <div class="st-stack st-auth-actions"><button class="st-btn st-primary">${join?'注册并完善名片':'登录'}${icon('arrow-right',17)}</button>
        </div>
        <p class="st-muted st-small">使用用户名和密码登录。注册后可以完善创业名片并发布内容。</p>
      </form>
    </div>`;
  }

  function compose(id) {
    const [rawType, step] = String(id || '').split('?');
    const type = fresh(rawType);
    const [title, , hint, placeholder] = kinds[type];
    const draft = state.drafts[type] || {};
    const previewing = step === 'preview' && draft.body;
    const publicNote = (draft.visibility || (state.preferences.personal?'仅自己':'公开')) === '公开';
    const topic = type === 'article' || type === 'post';
    const topics = unique([...(type==='article'?articles:posts).map(i=>i.tag), '创业日常','产品发布','找搭档','增长复盘']);
    const categories = unique([...projects.map(p=>p.category), 'AI 工具','效率工具','SaaS','开源项目','设计素材']);
    const stages = unique([...projects.map(p=>p.stage), '内测中','已上线']);
    const jobKinds = unique([...jobs.map(j=>j.kind), '项目合作','招聘','资源互换']);
    const extra = {
      post: select('谁可以看','visibility',['公开','仅自己'],publicNote?'公开':'仅自己'),
      article: `<label>摘要（选填）<textarea name="desc" rows="3" maxlength="120" placeholder="留空时自动提取正文开头">${esc(draft.desc || '')}</textarea></label>`,
      project: select('所属分类','category',categories,draft.category)
        + select('项目阶段','stage',stages,draft.stage),
      opportunity: select('机会类型','kind',jobKinds,draft.kind)
        + input('工作地点','city',draft.city,'线上或城市',18)
        + input('报酬或合作方式','pay',draft.pay,'如 4,000 元 / 项目',32)
    };
    const draftLinks = Object.entries(kinds).map(([key,[name,symbol]]) =>
      ['publish/'+key, icon(symbol,17)+name]);
    if (previewing) return `<div class="st-center">
      ${head('发布预览',to('publish/'+type,'继续编辑','st-text'))}
      <section class="st-panel st-stack">
        <div class="st-row">${myName()}<span class="st-tag">${type==='post'&&!publicNote?'仅自己':title}</span></div>
        ${draft.title ? `<h1>${esc(draft.title)}</h1>`:''}
        ${draft.desc ? `<p class="st-muted">${esc(draft.desc)}</p>`:''}
        ${pills([draft.category,draft.stage,draft.kind,draft.city,draft.pay,draft.tag].filter(Boolean).map(esc))}
        <div class="st-doc">${esc(draft.body)}</div>
        ${draft.tags ? pills(tokens(draft.tags)) : ''}
        <div class="st-row st-divide">${to('publish/'+type,'上一步','st-btn')}${button('commit/'+type, !publicNote&&type==='post'?'保存记录':'确认发布','st-btn st-primary st-end')}</div>
      </section></div>`;
    return `<div class="st-stack">
      ${head('发布'+title,to('me/drafts',icon('folder',17)+'草稿箱','st-text'))}
      <form data-st-form="compose" data-kind="${type}" class="st-stack">
        <div class="st-split">
          <section class="st-panel st-stack">
            ${tabs(draftLinks,'publish/'+type)}
            <div class="st-row st-author">${myName()}</div>
            ${type !== 'post' ? `<input class="st-large" aria-label="${title}标题" maxlength="50" name="title" required placeholder="${type === 'project'?'项目名称':type === 'opportunity'?'用一句话描述你要找的人':'文章标题'}" value="${esc(draft.title||'')}">` : ''}
            ${type==='project' ? input('一句话介绍','desc',draft.desc,'哪类用户会用它来解决什么问题？',60) : ''}
            <textarea class="st-body" rows="${type==='post'?9:11}" aria-label="${title}正文" name="body" placeholder="${placeholder}" maxlength="${type==='article'?10000:1500}" required>${esc(draft.body || '')}</textarea>
            <div class="st-row st-muted st-small st-divide"><span data-st-status aria-live="polite">${draft.body || draft.title ? '已载入本地草稿' : '自动保存到本机'}</span>
              <span class="st-end"><span data-st-count>${draft.body?.length || 0}</span> / ${type==='article'?'10,000':'1,500'}</span></div>
          </section>
          <aside class="st-panel st-stack">
            <div><h2>发布设置</h2><p class="st-muted st-hint">${hint}</p></div>
            ${topic ? select('话题','tag',topics,draft.tag) : ''}
            ${extra[type]}
            ${type==='opportunity' ? input('技能标签 · 逗号分隔','tags',draft.tags,'如 前端，设计',50) : ''}
            <div class="st-row st-divide">
              ${button('draft','存草稿','st-text')}
              <button class="st-btn st-end" name="step" value="preview">预览</button>
              <button class="st-btn st-primary" name="step" value="publish">发布</button>
            </div>
          </aside>
        </div>
      </form></div>`;
  }

  function storeDraft(form, announce=false) {
    const type = fresh(form.dataset.kind);
    const draft = Object.fromEntries(new FormData(form));
    state.drafts[type] = draft;
    form.querySelector('[data-st-count]').textContent = draft.body.length;
    form.querySelector('[data-st-status]').textContent = '已保存到本机 · '+textTime();
    persist();
    if (announce) toast('草稿已保存，可在「我的」中继续写');
    return type;
  }

  async function publish(type) {
    const draft = state.drafts[type];
    if (!draft?.body?.trim()) return go('publish',type);
    const title = (draft.title || '').trim();
    const body = draft.body.trim();
    const desc = (draft.desc || '').trim();
    try {
      let id = '';
      if (type === 'post') {
        const vis = (draft.visibility || (state.preferences.personal ? '仅自己' : '公开')) === '仅自己' ? 'private' : 'public';
        const created = await api('/api/v1/notes', {method:'POST', body:{
          content_text: body, visibility: vis, topic: draft.tag || '', title: ''
        }});
        id = created.id;
        delete state.drafts[type];
        persist();
        await loadCommunity();
        if (vis === 'private') go('me','private');
        else go('post', id);
        toast(vis === 'private' ? '已保存，仅自己可见' : '动态已发布');
        return;
      }
      if (type === 'article') {
        const created = await api('/api/v1/articles', {method:'POST', body:{
          title, body_html: textToHtml(body), summary: desc || body.slice(0,90), status: 'published', is_original: true
        }});
        id = created.id;
      } else if (type === 'project') {
        const created = await api('/api/v1/projects', {method:'POST', body:{
          name: title, desc, about: body, category: draft.category, stage: draft.stage
        }});
        id = created.id;
      } else {
        const created = await api('/api/v1/opportunities', {method:'POST', body:{
          title, kind: draft.kind, city: draft.city, pay: draft.pay, desc: body,
          tags: [...new Set((draft.tags || '').split(/[，、,\n]+/).map(s=>s.trim()).filter(Boolean))].slice(0,5)
        }});
        id = created.id;
      }
      delete state.drafts[type];
      persist();
      await loadCommunity();
      go(type, id);
      toast(kinds[type][0] + '已发布');
    } catch (err) {
      toast(err.message);
    }
  }

  const previewMsg = id => state.threads[id]?.at(-1);
  const availableContacts = () => Object.keys(state.threads || {}).filter(id => byId(people, id) || personOf(id).name)
    .sort((a,b)=>(previewMsg(b)?.stamp || 0)-(previewMsg(a)?.stamp || 0));

  function inbox(id, inThread) {
    const [who, params=''] = String(id || '').split('?');
    const jobId = new URLSearchParams(params).get('job');
    const job = jobId && byId(jobs,jobId);
    const contacts = availableContacts();
    const fallback = contacts[0] || people.find(p => !isSelf(p.id))?.id || '';
    const contact = byId(people, job ? job.author : who) || (who ? personOf(who) : null) || (fallback ? personOf(fallback) : null);
    if (!contact) {
      return `<div class="st-inbox">${head('消息中心')}
        <section class="st-panel">${empty('mail','还没有私信','从创业者主页或机会详情发起第一次交流。','people','去认识创业者')}</section></div>`;
    }
    const selected = contact.id;
    if (selected && !contacts.includes(selected)) contacts.unshift(selected);
    const current = mobile() && !inThread ? '' : selected;
    if (inThread && selected) {
      api('/api/v1/messages/read?user_id=' + encodeURIComponent(selected), {method:'POST'}).then(() => {
        const msgs = state.threads[selected] || [];
        const unreadHere = msgs.filter(m => !m.mine).length;
        if (unreadHere) state.unread = Math.max(0, state.unread); // unread count refreshed on next load
      }).catch(() => {});
    }
    const list = contacts.map(personId => {
      const person = personOf(personId);
      const recent = previewMsg(personId);
      return `<a class="st-contact ${sameId(current, personId) ? 'st-selected' : ''}" href="#chat/${personId}">
        ${avatar(personId,44)}
        <div class="st-grow"><div class="st-row"><strong>${esc(person.name)}</strong>
          <time class="st-small st-muted st-end">${esc(recent?.time||'')}</time></div>
          <div class="st-row"><span class="st-line st-grow st-muted">${esc(recent?.text || '开始第一次交流')}</span></div></div></a>`;
    }).join('');
    const messages = state.threads[selected] || [];
    const header = inThread && mobile() ? '' : head('消息中心', state.unread ? button('read','全部已读','st-text') : '<span class="st-muted">全部已读</span>');
    const context = job && !isSelf(job.author) ?
      `<a class="st-application st-row" href="#opportunity/${job.id}">${glyph('briefcase')}<div class="st-grow">
        <span class="st-muted st-small">申请合作 · ${esc(job.pay)}</span><h3>${esc(job.title)}</h3></div>${icon('chevron-right',18)}</a>`:'';
    const hasApplied = job && messages.some(m => sameId(m.job, job.id));
    const isApplying = !!context && !hasApplied;
    const intro = isApplying ? `你好，我是${member().name}，想申请「${job.title}」。我擅长${(member().skills||[]).slice(0,2).join('和') || '把事情做成'}，可以聊聊具体分工吗？` : '';
    requestAnimationFrame(reveal);
    return `<div class="st-inbox">${header}
      <section class="st-panel st-inbox-grid ${inThread?'st-opened':''}">
        <aside class="st-contacts"><div class="st-contact-head"><h3>私信</h3><span class="st-tag">${contacts.length}</span></div>${list}</aside>
        <div class="st-room">
          <div class="st-row st-room-head">
            ${mobile()?`<a href="#messages" aria-label="返回消息列表" class="st-back">${icon('arrow-left',19)}</a>`:''}
            <a class="st-jump st-grow" href="#person/${selected}">${avatar(selected,38)}<div>
              <h3>${esc(contact.name)}</h3><p class="st-muted st-small">${esc(contact.role)} · ${esc(contact.city)}</p></div></a>
            ${to('person/'+selected,'查看名片','st-text')}</div>
          ${context}
          <div class="st-conversation" role="log" aria-label="聊天记录">
            ${!messages.length?`<div class="st-empty">${avatar(selected,60)}<h3>${esc(contact.name)}</h3><p class="st-muted">${esc(contact.bio)}</p></div>`:''}
            ${messages.map(m => m.mine ? `<div class="st-bubble-row st-mine"><div class="st-bubble">
              ${m.job?`<a href="#opportunity/${m.job}" class="st-callout">${icon('briefcase',15)}合作申请${icon('chevron-right',14)}</a>`:''}${esc(m.text)}</div>${avatar(state.userId,32)}</div>
              <div class="st-delivery">${esc(m.time)} · ${m.job?'已申请':'已发送'}</div>` :
              `<p class="st-muted st-small st-time">${esc(m.time)}</p>
              <div class="st-bubble-row">${avatar(selected,32)}<div class="st-bubble">${esc(m.text)}</div></div>`).join('')}
          </div>
          <form class="st-chat-box" data-st-form="chat" data-user="${esc(selected)}" data-job="${isApplying ? job.id : ''}">
            <label><textarea aria-label="消息" name="message" required rows="${isApplying ? 3 : 2}" maxlength="600" placeholder="输入消息…">${esc(intro)}</textarea></label>
            <div class="st-row"><span class="st-muted st-small">${hasApplied ? '已发出合作申请' : '发送前可以修改内容'}</span>
              <button class="st-btn st-primary st-end">${icon('send',16)}${isApplying?'发送申请':'发送'}</button></div>
          </form>
        </div>
      </section></div>`;
  }

  window.studioPage = (route,id) => {
    initialize();
    const screens = {
      me:space, saved:() => library(true), following:() => library(false),
      settings, login, edit:editCard, messages:() => inbox(id,false), chat:() => inbox(id,true), publish:compose
    };
    const active = screens[route];
    if (!active) return '';
    const view = state.loggedIn === false && route !== 'login' ? login() : active(id);
    return `<div class="st-root${mobile() ? ' st-compact' : ''}">${view}</div>`;
  };

  document.addEventListener('input',event => {
    const target = event.target;
    const form = target.closest('[data-st-form]');
    if (!form) return;
    target.setCustomValidity?.('');
    if (form.dataset.stForm === 'compose') storeDraft(form);
  });

  document.addEventListener('change',event => {
    const pref = event.target.dataset.pref;
    if (pref && Object.hasOwn(state.preferences,pref)) {
      state.preferences[pref] = event.target.checked;
      api('/api/v1/users/preferences', {method:'PUT', body:{[pref]: event.target.checked}})
        .then(() => toast('设置已保存'))
        .catch(err => { state.preferences[pref] = !event.target.checked; render(); toast(err.message); });
    }
  });

  document.addEventListener('click',event => {
    const action = event.target.closest('[data-st]');
    if (!action) return;
    const [key,value] = action.dataset.st.split('/');
    switch (key) {
      case 'back': back(); break;
      case 'draft': storeDraft(action.form,true); break;
      case 'commit': publish(fresh(value)); break;
      case 'read':
        api('/api/v1/messages/read', {method:'POST'}).then(async () => {
          await loadCommunity(); render(); toast('消息已全部标为已读');
        }).catch(err => toast(err.message));
        break;
      case 'logout':
        logoutUser().then(() => go('login'));
        break;
    }
  });

  document.addEventListener('submit',event => {
    const form = event.target;
    const screen = form.dataset.stForm;
    if (!screen) return;
    event.preventDefault();
    for (const input of form.querySelectorAll('textarea[required], input[required]')) {
      if (input.value.trim()) continue;
      input.setCustomValidity('请填写有效内容');
      input.reportValidity();
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    switch (screen) {
      case 'compose': {
        const type = storeDraft(form);
        if (event.submitter?.value === 'preview') go('publish',type+'?preview');
        else publish(type);
        break;
      }
      case 'profile': {
        const skills = [...new Set((data.skills || '').split(/[，、,\n]+/).map(s=>s.trim()).filter(Boolean))].slice(0,5);
        if (!skills.length) {
          form.elements.skills.setCustomValidity('请填写至少一个技能');
          form.elements.skills.reportValidity();
          return;
        }
        api('/api/v1/users/profile', {method:'PUT', body:{
          name: data.name.trim(), role: data.role.trim(), city: data.city.trim(),
          stage: data.stage, bio: data.bio.trim(), skills, open: !!data.open
        }}).then(async () => {
          await loadCommunity(); go('me'); toast('创业名片已更新');
        }).catch(err => toast(err.message));
        break;
      }
      case 'chat': {
        const id = form.dataset.user;
        api('/api/v1/messages', {method:'POST', body:{
          user_id: id, text: data.message.trim(), opportunity_id: form.dataset.job || ''
        }}).then(async () => {
          await loadCommunity();
          const same = location.hash.startsWith('#chat/'+id);
          if (!same) go('chat',id);
          else render();
          if (form.dataset.job) toast('合作申请已发送');
        }).catch(err => toast(err.message));
        break;
      }
      case 'login': {
        const username = data.username.trim();
        const password = data.password;
        const run = data.mode === 'join' ? registerUser(username, password) : loginUser(username, password);
        run.then(() => {
          form.reset();
          go(data.mode === 'join' ? 'edit' : 'me');
          toast(data.mode === 'join' ? '注册成功，请完善名片' : '已登录');
        }).catch(err => toast(err.message));
        break;
      }
    }
  });
})();
