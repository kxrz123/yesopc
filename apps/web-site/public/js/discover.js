// The catalogue uses the same people and projects as the feed.
// Filters survive a trip to a detail page within this preview.
(() => {
  'use strict';
  const filters = {};
  const fallbackBoards = [
    {
      name: '编程工具', unit: '本周收藏', rule: '按近 7 天站内收藏人数降序排列，每人只计一次。',
      items: [
        {title:'Cursor', category:'AI 编辑器', metric:328, detail:'在项目里直接修改代码，适合边读边改。'},
        {title:'VS Code', category:'代码编辑器', metric:279, detail:'通过扩展配置编辑、调试和远程开发环境。'},
        {title:'Docker', category:'部署工具', metric:186, detail:'把运行环境和应用一起打包，便于重复部署。'},
        {title:'Postman', category:'接口调试', metric:143, detail:'把多组接口请求存为集合，方便后续回归检查。'},
        {title:'Notion', category:'文档协作', metric:92, detail:'把产品文档、用户反馈和迭代计划放在一起。'}
      ]
    },
    {
      name: '开源项目', unit: '新增 Star', rule: '按近 7 天仓库新增的 Star 数降序排列。',
      items: [
        {title:'Ollama', category:'Go', metric:1420, detail:'在自己的电脑上试用和管理大语言模型。'},
        {title:'Supabase', category:'TypeScript', metric:984, detail:'为小型产品搭建数据库、身份验证和文件存储。'},
        {title:'LangChain', category:'Python / TypeScript', metric:738, detail:'把模型、检索和外部工具组合成应用流程。'},
        {title:'Next.js', category:'TypeScript', metric:615, detail:'用 React 开发带服务端渲染的 Web 应用。'},
        {title:'FastAPI', category:'Python', metric:526, detail:'通过类型声明生成接口文档和数据校验逻辑。'}
      ]
    },
    {
      name: '算力价格', unit: '美元 / 小时', rule: '按单卡每小时示例价格升序排列，未计存储和流量。不同型号的性能有差异。',
      items: [
        {title:'RunPod', category:'RTX 4090', metric:0.6, detail:'全球节点', memory:'24 GB'},
        {title:'Azure', category:'NVIDIA T4', metric:0.7, detail:'美国、欧洲', memory:'16 GB'},
        {title:'AWS', category:'NVIDIA L4', metric:0.9, detail:'美国、欧洲', memory:'24 GB'},
        {title:'Lambda', category:'NVIDIA A10', metric:1.1, detail:'美国', memory:'24 GB'},
        {title:'GCP', category:'NVIDIA A100', metric:3.8, detail:'美国', memory:'40 GB'}
      ]
    }
  ];
  const boardList = () => rankings.length ? rankings : fallbackBoards;

  const byId = (items, id) => items.find(item => String(item.id) === String(id));
  const unique = values => [...new Set(values.filter(Boolean))];
  const link = (route, content, cls = '') => `<a class="${cls}" href="#${route}">${content}</a>`;
  const tags = items => `<div class="ds-tags">${items.map(t => `<span class="tag">${t}</span>`).join('')}</div>`;
  const inline = (symbol, label) => `<span class="ds-inline">${icon(symbol, 15)}${label}</span>`;
  const heading = (title, intro, action = '') => `<div class="ds-head">
    <div><h1>${title}</h1><p>${intro}</p></div>${action}
  </div>`;
  const add = (type, label) => `<button class="btn primary" data-go="publish/${type}">${icon('plus', 17)}${label}</button>`;
  const chips = (group, options, current) => `<div class="ds-chips">${options.map((label, i) =>
    `<button type="button" data-ds-filter="${group}" data-index="${i}" aria-pressed="${current === i}">${label}</button>`).join('')}</div>`;
  const tagLine = (item, date) => `<div class="ds-tiny">${item}<span class="ds-dot"></span>${date}</div>`;
  const more = (route, label) => link(route, label + icon('arrow-right', 15), 'ds-more');
  const bar = label => `<div class="ds-breadcrumb"><button type="button" data-ds-back>${icon('arrow-left', 17)}返回</button><span>/</span>${label}</div>`;
  const memberLink = id => isSelf(id) ? 'me' : `person/${id}`;
  const userLine = (id, size = 26) => {
    const person = personOf(id);
    return link(memberLink(id), avatar(id, size) + esc(person.name), 'ds-userline');
  };
  const subTitle = (title, action = '') => `<div class="ds-subhead"><h2>${title}</h2>${action}</div>`;

  // A small, decorative trophy built on the same stepped grid as the brand artwork.
  const cup = `<svg class="ds-cup" viewBox="0 0 45 32" fill="none" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#B4D5FF" d="M0 29h45v2H0zm5-2h35v2H5zm5-2h25v2H10z"/>
    <path fill="#643B18" fill-rule="evenodd" d="M14 3h17v3h5v7h-2v3h-5v1h-3v2h-2v3h4v3H17v-3h4v-3h-2v-2h-3v-1h-5v-3H9V6h5zm-3 5v4h2v2h3v-2h-2V8zm23 0h-3v4h-2v2h3v-2h2z"/>
    <path fill="#FFBE41" d="M15 4h15v8h-2v3h-3v2h-2v6h4v1h-9v-1h4v-6h-2v-2h-3v-3h-2z"/>
    <path fill="#FFF1A6" d="M16 5h12v1H16zm1 2h2v5h-2z"/>
    <path fill="#E4882D" d="M28 6h2v6h-2v3h-3v2h-3v-2h2v-2h2v-2h2z"/>
    <path fill="#4284FF" d="M4 2h1v2h2v1H5v2H4V5H2V4h2zm34 12h1v2h2v1h-2v2h-1v-2h-2v-1h2zM8 21h2v2H8z"/>
    <path fill="#FFAA28" d="M37 2h2v2h-2zM6 14h1v2h2v1H7v2H6v-2H4v-1h2z"/>
  </svg>`;

  function rankingsView() {
    const boards = boardList();
    const tab = Math.min(filters.rank || 0, Math.max(0, boards.length - 1));
    const board = boards[tab] || {name:'榜单', unit:'', rule:'', items:[]};
    const compute = board.id === 'compute' || board.name === '算力价格';
    const rows = (board.items || []).map((item, i) => {
      const value = Number(item.metric || 0);
      const metric = compute ? '$' + value.toFixed(2) : value.toLocaleString('en-US');
      return `<li class="ds-rankrow">
        <span class="ds-num">${String(i + 1).padStart(2, '0')}</span>
        <div class="ds-rankname"><b>${esc(item.title)}</b><span>${esc(item.category)}${item.memory ? ' · ' + esc(item.memory) : ''}</span></div>
        <p>${esc(item.detail)}</p><strong>${metric}</strong>
      </li>`;
    }).join('');
    return `<div class="ds-board">
      ${heading('创业工具榜', '比较常用工具、开源项目和云端算力。', cup)}
      <div class="ds-filters">${chips('rank', boards.map(b => b.name), tab)}</div>
      <section class="panel ds-ranktable">
        <div class="ds-rankrow ds-rankhead"><span>排名</span><span>${compute ? '服务商 / 型号' : '名称 / 类别'}</span><p>${compute ? '可用地区' : '主要用途'}</p><span>${esc(board.unit)}</span></div>
        <ol>${rows}</ol>
      </section>
      <div class="ds-rule"><b>编辑榜单</b><span>${esc(board.rule)}</span></div>
    </div>`;
  }

  function catalog(route) {
    const isPeople = route === 'people';
    const isMarket = route === 'market';
    const data = isPeople ? people : isMarket ? projects : jobs;
    const key = isPeople ? 'stage' : isMarket ? 'category' : 'kind';
    const values = unique(data.map(row => row[key]));
    if (isPeople) {
      const stages = ['起步期', '验证期', '增长期', '稳定期'];
      values.sort((a,b) => stages.indexOf(a) - stages.indexOf(b));
    }
    const choices = ['全部', ...values];
    const query = filters[route + 'Query'] || '';
    const location = filters[route + 'City'] || '';
    const index = Math.max(0, choices.indexOf(filters[route]));
    const matches = data.filter(row => {
      if (index && row[key] !== choices[index]) return false;
      if (location && row.city !== location) return false;
      const author = personOf(row.author);
      const terms = [row.name, row.title, row.bio, row.desc, row.city, row.stage, row.category, row.kind,
        row.role, author?.name, ...(row.skills || []), ...(row.tags || [])].join(' ').toLowerCase();
      return !query || terms.includes(query.toLowerCase());
    });
    const title = isPeople ? '创业者' : isMarket ? '项目市场' : '机会广场';
    const placeholder = isPeople ? '搜索姓名、技能' : isMarket ? '搜索项目、创作者' : '搜索机会、技能';
    const intro = isPeople ? '按阶段、城市或技能，找到有共同目标的创业伙伴。'
      : isMarket ? '看看一人公司做出了哪些产品，和创作者聊聊。' : '找一次项目合作，或加入一支小团队。';
    const action = isPeople ? '' : isMarket ? add('project', '提交项目') : add('opportunity', '发布机会');
    const select = isMarket ? '' : `<select aria-label="按城市筛选" data-ds-city="${route}"><option value="">全部地区</option>${unique(data.map(item => item.city)).map(city =>
      `<option${location === city ? ' selected' : ''}>${city}</option>`).join('')}</select>`;
    const search = `<form data-ds-find="${route}" role="search">
      <input type="search" aria-label="${placeholder}" placeholder="${placeholder}" name="q" value="${esc(query)}" maxlength="60">
      <button type="submit" title="搜索" aria-label="搜索">${icon('search', 18)}</button>
    </form>`;
    const empty = `<div class="panel ds-empty">${icon('search', 30)}<h2>没有匹配的${isPeople ? '创业者' : isMarket ? '项目' : '机会'}</h2>
      <p>换一个关键词，或放宽筛选条件再试。</p><button class="btn" data-ds-clear="${route}">清空筛选</button></div>`;
    const cards = matches.map(isPeople ? personCard : isMarket ? projectCard : jobCard).join('');
    return `${heading(title, intro, action)}
      <div class="ds-filters">
        ${chips(route, choices, index)}
        <div class="ds-tools">${select}${search}</div>
      </div>
      ${query && matches.length ? `<div class="ds-found" role="status">“${esc(query)}” · ${matches.length} 个结果<button data-ds-clear="${route}">清空筛选${icon('x', 14)}</button></div>` : ''}
      ${!matches.length ? empty : `<div class="ds-grid ds-grid-${route}">${cards}</div>`}`;
  }

  function personCard(p) {
    return `<article class="panel ds-person ds-card">
      <div class="ds-row">
        ${link(memberLink(p.id), avatar(p.id, mobile() ? 46 : 54) + `<div><h2>${esc(p.name)}</h2><p>${esc(p.role)} · ${esc(p.city)}</p></div>`, 'ds-identity')}
        ${isSelf(p.id) ? '<span class="tag">我</span>' : followBtn(p.id)}
      </div>
      <p class="ds-description">${esc(p.bio)}</p>
      ${tags(p.skills || [])}
      <div class="ds-foot"><span>${p.stage}</span>${more(memberLink(p.id), '查看主页')}</div>
    </article>`;
  }

  function jobCard(item) {
    const route = 'opportunity/' + item.id;
    return `<article class="panel ds-job ds-card">
      <div class="ds-row"><div class="ds-byline">${userLine(item.author)}${tagLine(item.city, item.time)}</div>${saveBtn('opportunity', item.id)}</div>
      ${link(route, `<h2>${esc(item.title)}</h2><p class="ds-description">${esc(item.desc)}</p>`, 'ds-open')}
      ${tags([item.kind, ...(item.tags || [])])}
      <div class="ds-foot"><strong>${item.pay}</strong>${more(route, '查看机会')}</div>
    </article>`;
  }

  // Miniature product previews are vectors, so the same artwork can fill the detail page.
  function preview(project) {
    const hashed = [...String(project.id || project.name || '')].reduce((n, c) => n + c.charCodeAt(0), 0);
    const key = project.logo >= 1 && project.logo <= 6 ? Number(project.logo) : ((hashed % 6) + 1);
    const colors = [
      ['#e4edff', '#4779ef'], ['#dfe7ff', '#5364f1'], ['#ffedcf', '#d57033'],
      ['#d6f5e9', '#16845d'], ['#d5ecff', '#3073d7'], ['#dcf0e9', '#17756f'], ['#f7e0ec', '#ab5082']
    ][key];
    const lines = (x, y, widths, color = '#d6dfed') => widths.map((w,i) =>
      `<rect x="${x}" y="${y + 8*i}" width="${w}" height="3" rx="1.5" fill="${color}"/>`).join('');
    const mountain = (x,y,w,h,sky,land,back) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 80 70" preserveAspectRatio="none">
      <rect width="80" height="70" fill="${sky}"/><circle fill="#FFF6DB" cx="56" cy="18" r="9"/>
      <path fill="${back}" d="M0 48 20 22 35 39 50 29 80 49V70H0Z"/>
      <path fill="${land}" d="M0 38 18 48 41 38 56 46 80 28V70H0Z"/>
      <path fill="#fff" opacity=".23" d="M0 56h80v14H0zm23 3h32v1H23zm10 4h39v1H33z"/>
    </svg>`;
    let body;
    switch (key) {
      case 1:
        body = `<text x="17" y="42">产品访谈 · 02</text><text x="211" y="42" font-size="9" fill="currentColor">08:32</text>
          ${Array.from({length: 56}, (_, i) => {
            const h = 2 + Math.round(Math.abs(Math.sin(i/2) * Math.cos(i/7) * 26));
            return `<rect fill="${i < 39 ? 'currentColor' : '#bdc8eb'}" x="${16 + i*4}" y="${63-h/2}" width="2" height="${h}" rx="1"/>`;
          }).join('')}
          <circle cx="21" cy="91" r="4" fill="currentColor"/>${lines(33,89,[180,156,170])}`;
        break;
      case 2:
        body = `<text x="16" y="42">我的一天</text>
          ${['09:00', '11:00', '14:00'].map((hour, i) => `<text x="16" y="${62+i*22}" font-size="9" fill="#718298">${hour}</text>
            <rect x="52" y="${51+i*22}" width="${[171,132,182][i]}" height="16" rx="4" fill="${['#fce4be','#dbefe8','#e1e8ff'][i]}"/>
            <text x="60" y="${62+i*22}" font-size="9">${['梳理访谈记录','发布设计稿','产品评审'][i]}</text>`).join('')}`;
        break;
      case 3:
        body = `<rect x="12" y="28" width="38" height="88" rx="4" fill="#edf5f1"/>
          ${lines(19,38,[24,19,22,16,24,16])}
          <text x="65" y="48" font-size="13">Hello,</text><text x="65" y="64" font-size="13">world!</text>
          ${lines(65,73,[69,53])}
          <rect x="65" y="91" width="35" height="10" rx="3" fill="currentColor"/>
          ${mountain(151,36,84,67,'#bfdfec','#518b7c','#79b5a1')}`;
        break;
      case 4:
        body = `<text x="16" y="44">订阅趋势</text><text x="16" y="63" font-size="15">1,286</text>
          <path fill="#e1eeff" d="M17 95L43 86 65 90 89 77 112 79 138 60 157 67 183 49 207 55 235 34V108H17Z"/>
          <path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" d="M17 95L43 86 65 90 89 77 112 79 138 60 157 67 183 49 207 55 235 34"/>
          <circle cx="235" cy="34" r="3.5" fill="currentColor"/>`;
        break;
      case 5:
        body = `<text x="14" y="40">山野影像</text><text x="184" y="40" font-size="8" fill="#7d918f">COLLECTION</text>
          ${mountain(14,50,74,63,'#e9bac2','#60618d','#b387a3')}
          ${mountain(91,50,74,63,'#79bbc7','#29776f','#409293')}
          ${mountain(168,50,74,63,'#ffcd9f','#9a5f4d','#d08555')}`;
        break;
      case 6:
        body = `<rect x="15" y="28" width="225" height="25" rx="3" fill="#f7e8f1"/>
          <text x="25" y="44">一周好读</text><text x="200" y="44" font-size="9" fill="currentColor"># 36</text>
          ${[0,1,2].map(i => `<rect x="${16+i*76}" y="63" width="69" height="25" rx="3" fill="${['#f7d5a3','#d6ddff','#bce9dd'][i]}"/>${lines(16+i*76,96,[62,44])}`).join('')}`;
        break;
      default:
        body = `<text x="18" y="50" font-size="15">我的项目</text>${lines(18,65,[181,210,133])}<rect x="18" y="95" width="60" height="9" rx="3" fill="currentColor"/>`;
    }
    return `<div class="ds-preview" style="--ds-art:${colors[0]};color:${colors[1]}" aria-hidden="true">
      <svg viewBox="0 0 256 125" fill="#203047" font-size="11" font-weight="600">
        <rect width="256" height="125" rx="7" fill="white"/><path d="M0 18H256" stroke="#e8edf6"/>
        <circle cx="12" cy="10" r="2" fill="#f39786"/><circle cx="19" cy="10" r="2" fill="#efcd7a"/><circle cx="26" cy="10" r="2" fill="#84cdb5"/>
        ${body}
      </svg>
    </div>`;
  }

  function projectCard(item) {
    const route = 'project/' + item.id;
    return `<article class="panel ds-card ds-project">
      <a class="ds-cover" href="#${route}" aria-label="查看${item.name}">${preview(item)}</a>
      <div class="ds-row">${link(route, logo(item.id, 44) + `<div><h2>${esc(item.name)}</h2><p>${esc(item.category)} · ${esc(item.stage)}</p></div>`, 'ds-identity')}
        ${saveBtn('project', item.id)}</div>
      ${link(route, esc(item.desc), 'ds-description ds-open')}
      <div class="ds-foot">${userLine(item.author, 24)}${inline('heart', item.likes)}</div>
    </article>`;
  }

  const message = (author, job) => isSelf(author)
    ? '<button class="btn" data-go="me">我的主页</button>'
    : `<button class="btn primary" data-go="chat/${author}${job ? '?job=' + job : ''}">${icon('message-circle', 17)}${job ? '申请合作' : '发私信'}</button>`;
  const workLine = project => link('project/' + project.id,
    logo(project.id, 42) + `<div><h3>${esc(project.name)}</h3><p>${esc(project.desc)}</p></div>` + icon('chevron-right',17), 'ds-line');
  const opportunityLine = item => link('opportunity/' + item.id,
    `<div><h3>${esc(item.title)}</h3><p>${esc(item.kind)} · ${esc(item.city)} · ${esc(item.pay)}</p></div>` + icon('chevron-right',17), 'ds-line');
  const updates = items => items.map(note => link('post/' + note.id, `
    <div>${tagLine('# ' + note.tag, note.time)}
      ${note.title ? `<h3 class="ds-posttitle">${esc(note.title)}</h3>` : ''}
      <p class="ds-post">${esc(note.text)}</p>
      <div class="ds-tiny">${inline('heart', note.likes)}${inline('message-circle', note.comments)}</div>
    </div>`, 'ds-line')).join('');
  const shelf = (title, items, draw, action = '') => items.length ? `<section class="panel ds-block">
    ${subTitle(title, action)}<div class="ds-list">${items.map(draw).join('')}</div></section>` : '';
  const maker = (author, job) => {
    const p = personOf(author);
    return `<aside class="panel ds-block">
      ${subTitle(job ? '机会发布者' : '项目创作者')}
      ${link(memberLink(p.id), avatar(p.id, 48) + `<div><h3>${esc(p.name)}</h3><p>${esc(p.role)} · ${esc(p.city)}</p></div>`, 'ds-identity')}
      <p class="ds-prose">${esc(p.bio)}</p>
      <div class="ds-actions">${message(p.id, job)}${isSelf(p.id) ? '' : followBtn(p.id)}</div>
    </aside>`;
  };

  function personPage(p) {
    const work = projects.filter(item => sameId(item.author, p.id));
    const openings = jobs.filter(item => sameId(item.author, p.id));
    const guides = articles.filter(item => sameId(item.author, p.id) && !item.private);
    const notes = posts.filter(item => sameId(item.author, p.id) && !item.private && item.visibility !== 'private');
    const followers = Number(p.followers) || 0;
    return `${bar('创业者主页')}
      <section class="panel ds-profile">
        <div class="ds-profileband"></div>
        <div class="ds-cardbody">
          <div class="ds-row">${avatar(p.id, mobile() ? 76 : 94)}
            <div class="ds-actions">${isSelf(p.id) ? '' : followBtn(p.id)}${message(p.id)}</div>
          </div>
          <h1>${esc(p.name)}</h1>
          <div class="ds-byline">${esc(p.role)}${inline('map-pin', esc(p.city))}<span>${esc(p.stage)}</span></div>
          <p class="ds-prose">${esc(p.bio)}</p>
          ${tags(p.skills || [])}
        </div>
        <div class="ds-stats"><span><b>${followers}</b>粉丝</span><span><b>${work.length}</b>项目</span><span><b>${notes.length}</b>动态</span></div>
      </section>
      <div class="ds-layout">
        <div class="ds-column">
          ${shelf('正在做的项目', work, workLine)}
          ${shelf('创业指南', guides, article => link('article/' + article.id,
            `<div><h3>${article.title}</h3><p>${article.desc}</p></div>` + icon('chevron-right',17), 'ds-line'))}
          <section class="panel ds-block">${subTitle('最近动态')}
            <div class="ds-list">${updates(notes) || '<p class="ds-prose">还没有公开动态。</p>'}</div>
          </section>
        </div>
        <div class="ds-column">
          ${shelf('发布的机会', openings, opportunityLine, more('opportunities','去广场'))}
          ${shelf('更多创业者', people.filter(person => !sameId(person.id, p.id) && !isSelf(person.id)).slice(0,3),
            person => link(memberLink(person.id), avatar(person.id, 38) + `<div><h3>${esc(person.name)}</h3><p>${esc(person.role)} · ${esc(person.city)}</p></div>` + icon('chevron-right',16), 'ds-line'), more('people','查看全部'))}
        </div>
      </div>`;
  }

  function projectPage(item) {
    const notes = posts.filter(post => sameId(post.project, item.id) && !post.private && post.visibility !== 'private');
    const related = projects.filter(project => project.id !== item.id)
      .sort((a,b) => Number(b.category === item.category) - Number(a.category === item.category)).slice(0,3);
    return `${bar('项目详情')}<div class="ds-layout">
      <article class="panel ds-block ds-product">
        <div class="ds-row">
          <div class="ds-identity">${logo(item.id, mobile() ? 52 : 64)}<div><h1>${esc(item.name)}</h1><p>${esc(item.category)} · ${esc(item.stage)}</p></div></div>
          ${saveBtn('project',item.id)}
        </div>
        <p class="ds-prose">${esc(item.desc)}</p>
        ${preview(item)}
        <h2>项目介绍</h2>
        <p class="ds-prose">${esc(item.about || item.desc)}</p>
        ${notes.length ? `${subTitle('项目动态')}<div class="ds-list">${updates(notes)}</div>` : ''}
      </article>
      <div class="ds-column">
        ${maker(item.author)}
        ${shelf('创作者的合作机会', jobs.filter(job => sameId(job.author, item.author)), opportunityLine)}
        ${shelf('更多项目', related, workLine, more('market','逛市场'))}
      </div>
    </div>`;
  }

  function opportunityPage(item) {
    const other = jobs.filter(job => job.id !== item.id)
      .sort((a,b) => Number(b.kind === item.kind) - Number(a.kind === item.kind)).slice(0, 3);
    const work = projects.filter(project => sameId(project.author, item.author));
    return `${bar('机会详情')}<div class="ds-layout">
      <div class="ds-column">
        <article class="panel ds-block ds-offer">
          <div class="ds-row">${tagLine(item.kind, item.time)}${saveBtn('opportunity', item.id)}</div>
          <h1>${esc(item.title)}</h1>
          <div class="ds-byline"><strong class="ds-pay">${esc(item.pay)}</strong>${inline('map-pin', esc(item.city))}</div>
          ${tags(item.tags || [])}<h2>需求说明</h2>
          <p class="ds-prose">${esc(item.desc)}</p>
          ${isSelf(item.author) ? '' : '<p class="ds-help">联系时可以附上过往作品、可投入时间和希望的合作方式。</p>'}
        </article>
        ${shelf('发布者的项目', work, workLine)}
      </div>
      <div class="ds-column">
        ${maker(item.author,item.id)}
        ${shelf('更多机会', other, opportunityLine, more('opportunities','去广场'))}
      </div>
    </div>`;
  }

  function details(route, id) {
    const [items, draw, directory] = {
      person: [people, personPage, 'people'],
      project: [projects, projectPage, 'market'],
      opportunity: [jobs, opportunityPage, 'opportunities']
    }[route];
    const item = id ? byId(items,id) : items[0];
    return item ? draw(item) : `<section class="panel ds-empty"><h2>内容暂时无法查看</h2>
      <p>这条内容可能已被删除，或仅对作者可见。</p>${more(directory, '返回目录')}</section>`;
  }

  window.discoverPage = (route, id) => {
    const content = route === 'rank' ? rankingsView()
      : ['market', 'people', 'opportunities'].includes(route) ? catalog(route) : details(route, id);
    return `<div class="ds-root">${content}</div>`;
  };

  document.addEventListener('click', event => {
    const btn = event.target.closest('.ds-root button');
    if (!btn) return;
    const {dsFilter, index, dsClear, dsBack} = btn.dataset;
    if (dsBack !== undefined) return back();
    if (dsFilter) {
      filters[dsFilter] = dsFilter === 'rank' ? Number(index) : btn.textContent;
      render();
      const active = document.querySelector('.ds-chips [aria-pressed="true"]');
      if (active) {
        active.focus({preventScroll:true});
        active.scrollIntoView({block:'nearest', inline:'nearest'});
      }
    }
    if (dsClear) {
      delete filters[dsClear];
      delete filters[dsClear + 'City'];
      delete filters[dsClear + 'Query'];
      render();
    }
  });
  document.addEventListener('change', event => {
    const city = event.target.dataset.dsCity;
    if (!city) return;
    filters[city + 'City'] = event.target.value;
    render();
  });
  document.addEventListener('submit', event => {
    const route = event.target.dataset.dsFind;
    if (!route) return;
    event.preventDefault();
    filters[route + 'Query'] = event.target.elements.q.value.trim();
    render();
  });
})();
