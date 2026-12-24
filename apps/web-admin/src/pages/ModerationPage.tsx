import React from 'react';
import { Button, Input, Message, Space, Table, Tabs, Tag } from '@arco-design/web-react';
import { useNavigate } from 'react-router-dom';
import { apiUrl, authHeaders, clearAdminSession } from '../auth';

type Overview = {
  users: number;
  disabled_users: number;
  notes: number;
  hidden_notes: number;
  projects: number;
  hidden_projects: number;
  opportunities: number;
  hidden_opportunities: number;
  comments: number;
  hidden_comments: number;
  articles: number;
  hidden_articles: number;
};

type UserRow = {
  id: string;
  username: string;
  name: string;
  is_admin: boolean;
  disabled: boolean;
  created_at: string;
};

type ContentRow = {
  id: string;
  type: string;
  title: string;
  body: string;
  author: string;
  hidden: boolean;
  created_at: string;
};

const tabs = [
  { key: 'overview', title: '概览' },
  { key: 'users', title: '用户' },
  { key: 'note', title: '动态' },
  { key: 'project', title: '项目' },
  { key: 'opportunity', title: '机会' },
  { key: 'comment', title: '评论' },
  { key: 'article', title: '文章' },
] as const;

async function readError(res: Response) {
  const text = await res.text().catch(() => '');
  try {
    const data = JSON.parse(text);
    return String(data?.error || text || res.status);
  } catch {
    return text || `请求失败: ${res.status}`;
  }
}

export const ModerationPage: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = React.useState<(typeof tabs)[number]['key']>('overview');
  const [keyword, setKeyword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [overview, setOverview] = React.useState<Overview | null>(null);
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [items, setItems] = React.useState<ContentRow[]>([]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'overview') {
        const res = await fetch(apiUrl('/api/v1/admin/overview'), { headers: authHeaders() });
        if (!res.ok) throw new Error(await readError(res));
        setOverview(await res.json());
        return;
      }
      if (tab === 'users') {
        const res = await fetch(apiUrl(`/api/v1/admin/users?q=${encodeURIComponent(keyword)}`), {
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error(await readError(res));
        const data = await res.json();
        setUsers(data.items || []);
        return;
      }
      const res = await fetch(
        apiUrl(`/api/v1/admin/content?type=${tab}&q=${encodeURIComponent(keyword)}`),
        { headers: authHeaders() },
      );
      if (!res.ok) throw new Error(await readError(res));
      const data = await res.json();
      setItems(data.items || []);
    } catch (e) {
      Message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [tab, keyword]);

  React.useEffect(() => {
    load();
  }, [load]);

  const moderate = async (type: string, id: string, hidden: boolean) => {
    try {
      const res = await fetch(apiUrl('/api/v1/admin/moderate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ type, id, hidden }),
      });
      if (!res.ok) throw new Error(await readError(res));
      Message.success(hidden ? '已隐藏' : '已恢复');
      await load();
    } catch (e) {
      Message.error(String(e));
    }
  };

  const setDisabled = async (id: string, disabled: boolean) => {
    try {
      const res = await fetch(apiUrl('/api/v1/admin/users'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ id, disabled }),
      });
      if (!res.ok) throw new Error(await readError(res));
      Message.success(disabled ? '已停用账号' : '已恢复账号');
      await load();
    } catch (e) {
      Message.error(String(e));
    }
  };

  return (
    <div className="moderation-page">
      <header className="moderation-top">
        <div>
          <strong>YesOPC 管理后台</strong>
          <span>社区审核</span>
        </div>
        <Space>
          <Button onClick={() => navigate('/notes')}>内容发布</Button>
          <Button
            onClick={() => {
              clearAdminSession();
              navigate('/login');
            }}
          >
            退出
          </Button>
        </Space>
      </header>
      <Tabs activeTab={tab} onChange={(key) => setTab(key as typeof tab)}>
        {tabs.map((item) => (
          <Tabs.TabPane key={item.key} title={item.title} />
        ))}
      </Tabs>
      {tab !== 'overview' && (
        <div className="moderation-toolbar">
          <Input.Search
            allowClear
            placeholder="搜索用户名或内容"
            value={keyword}
            onChange={setKeyword}
            onSearch={() => load()}
            style={{ width: 280 }}
          />
          <Button onClick={() => load()}>刷新</Button>
        </div>
      )}
      {tab === 'overview' && overview && (
        <div className="moderation-cards">
          {[
            ['用户', overview.users, `停用 ${overview.disabled_users}`],
            ['动态', overview.notes, `隐藏 ${overview.hidden_notes}`],
            ['项目', overview.projects, `隐藏 ${overview.hidden_projects}`],
            ['机会', overview.opportunities, `隐藏 ${overview.hidden_opportunities}`],
            ['评论', overview.comments, `隐藏 ${overview.hidden_comments}`],
            ['文章', overview.articles, `隐藏 ${overview.hidden_articles}`],
          ].map(([title, total, hint]) => (
            <div className="moderation-card" key={String(title)}>
              <span>{title}</span>
              <strong>{total}</strong>
              <em>{hint}</em>
            </div>
          ))}
        </div>
      )}
      {tab === 'users' && (
        <Table
          rowKey="id"
          loading={loading}
          data={users}
          pagination={false}
          columns={[
            { title: '用户名', dataIndex: 'username' },
            { title: '名片', dataIndex: 'name' },
            {
              title: '角色',
              render: (_, row) => (row.is_admin ? <Tag color="arcoblue">管理员</Tag> : '社区用户'),
            },
            {
              title: '状态',
              render: (_, row) => (row.disabled ? <Tag color="red">已停用</Tag> : <Tag color="green">正常</Tag>),
            },
            {
              title: '操作',
              render: (_, row) =>
                row.is_admin ? null : (
                  <Button
                    size="mini"
                    status={row.disabled ? 'success' : 'danger'}
                    onClick={() => setDisabled(row.id, !row.disabled)}
                  >
                    {row.disabled ? '恢复' : '停用'}
                  </Button>
                ),
            },
          ]}
        />
      )}
      {tab !== 'overview' && tab !== 'users' && (
        <Table
          rowKey="id"
          loading={loading}
          data={items}
          pagination={false}
          columns={[
            { title: '标题', dataIndex: 'title' },
            { title: '作者', dataIndex: 'author', width: 140 },
            {
              title: '内容',
              dataIndex: 'body',
              render: (value: string) => <span className="moderation-body">{value}</span>,
            },
            {
              title: '状态',
              width: 100,
              render: (_, row) => (row.hidden ? <Tag color="red">已隐藏</Tag> : <Tag color="green">公开</Tag>),
            },
            {
              title: '操作',
              width: 120,
              render: (_, row) => (
                <Button size="mini" status={row.hidden ? 'success' : 'danger'} onClick={() => moderate(row.type, row.id, !row.hidden)}>
                  {row.hidden ? '恢复' : '隐藏'}
                </Button>
              ),
            },
          ]}
        />
      )}
    </div>
  );
};
