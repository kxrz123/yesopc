import React from 'react';
import {
  Button,
  Card,
  Descriptions,
  Grid,
  Input,
  Message,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from '@arco-design/web-react';
import { AdminRefreshContext } from '../AdminShell';
import { apiUrl, authHeaders } from '../auth';

const { Row, Col } = Grid;
const { Text } = Typography;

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

async function readError(res: Response) {
  const text = await res.text().catch(() => '');
  try {
    const data = JSON.parse(text);
    return String(data?.error || text || res.status);
  } catch {
    return text || `请求失败: ${res.status}`;
  }
}

function formatDateTime(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function useAdminLoader() {
  const { refreshKey, setLoading } = React.useContext(AdminRefreshContext);
  return { refreshKey, setLoading };
}

export const DashboardPage: React.FC = () => {
  const { refreshKey, setLoading } = useAdminLoader();
  const [overview, setOverview] = React.useState<Overview | null>(null);
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [notes, setNotes] = React.useState<ContentRow[]>([]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, usersRes, notesRes] = await Promise.all([
        fetch(apiUrl('/api/v1/admin/overview'), { headers: authHeaders() }),
        fetch(apiUrl('/api/v1/admin/users'), { headers: authHeaders() }),
        fetch(apiUrl('/api/v1/admin/content?type=note'), { headers: authHeaders() }),
      ]);
      if (!overviewRes.ok) throw new Error(await readError(overviewRes));
      if (!usersRes.ok) throw new Error(await readError(usersRes));
      if (!notesRes.ok) throw new Error(await readError(notesRes));
      setOverview(await overviewRes.json());
      const usersData = await usersRes.json();
      const notesData = await notesRes.json();
      setUsers((usersData.items || []).slice(0, 5));
      setNotes((notesData.items || []).slice(0, 5));
    } catch (e) {
      Message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [setLoading]);

  React.useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic title="用户总数" value={overview?.users ?? 0} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic title="动态总数" value={overview?.notes ?? 0} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic title="项目总数" value={overview?.projects ?? 0} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic title="文章总数" value={overview?.articles ?? 0} />
          </Card>
        </Col>
      </Row>

      <div className="content-section">
        <Card title="运营摘要">
          <Descriptions
            column={2}
            data={[
              { label: '当前角色', value: '平台管理员' },
              { label: '数据权限', value: '查看并维护社区用户、动态、项目、机会、评论和文章' },
              { label: '停用用户', value: String(overview?.disabled_users ?? 0) },
              { label: '隐藏内容', value: String((overview?.hidden_notes ?? 0) + (overview?.hidden_projects ?? 0) + (overview?.hidden_opportunities ?? 0) + (overview?.hidden_comments ?? 0) + (overview?.hidden_articles ?? 0)) },
              { label: '管理端框架', value: 'React + Vite + Arco Design' },
              { label: '当前数据源', value: 'ECS PostgreSQL 真实数据' },
            ]}
          />
        </Card>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={8}>
            <Card>
              <Statistic title="机会总数" value={overview?.opportunities ?? 0} />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card>
              <Statistic title="评论总数" value={overview?.comments ?? 0} />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card>
              <Statistic title="隐藏动态" value={overview?.hidden_notes ?? 0} />
            </Card>
          </Col>
        </Row>
        <Card title="最近用户" className="card-spacing">
          <Table
            rowKey="id"
            pagination={false}
            data={users}
            columns={[
              { title: '用户名', dataIndex: 'username' },
              { title: '名片', dataIndex: 'name', render: (value: string) => value || '-' },
              {
                title: '角色',
                render: (_: unknown, row: UserRow) =>
                  row.is_admin ? <Tag color="arcoblue">管理员</Tag> : '社区用户',
              },
              {
                title: '状态',
                render: (_: unknown, row: UserRow) =>
                  row.disabled ? <Tag color="red">已停用</Tag> : <Tag color="green">正常</Tag>,
              },
              { title: '注册时间', dataIndex: 'created_at', render: (value: string) => formatDateTime(value) },
            ]}
          />
        </Card>
        <Card title="最近动态" className="card-spacing">
          <Table
            rowKey="id"
            pagination={false}
            data={notes}
            columns={[
              { title: '标题', dataIndex: 'title' },
              { title: '作者', dataIndex: 'author', width: 140 },
              {
                title: '状态',
                width: 100,
                render: (_: unknown, row: ContentRow) =>
                  row.hidden ? <Tag color="red">已隐藏</Tag> : <Tag color="green">公开</Tag>,
              },
              { title: '发布时间', dataIndex: 'created_at', render: (value: string) => formatDateTime(value) },
            ]}
          />
        </Card>
      </div>
    </>
  );
};

export const UsersPage: React.FC = () => {
  const { refreshKey, setLoading } = useAdminLoader();
  const [keyword, setKeyword] = React.useState('');
  const [users, setUsers] = React.useState<UserRow[]>([]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl(`/api/v1/admin/users?q=${encodeURIComponent(keyword)}`), {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error(await readError(res));
      const data = await res.json();
      setUsers(data.items || []);
    } catch (e) {
      Message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, [keyword, setLoading]);

  React.useEffect(() => {
    void load();
  }, [load, refreshKey]);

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
    <Card title="用户管理" extra={<Text type="secondary">对应真实表：users</Text>}>
      <Space style={{ marginBottom: 16 }}>
        <Input.Search
          allowClear
          placeholder="搜索用户名或名片"
          value={keyword}
          onChange={setKeyword}
          onSearch={() => load()}
          style={{ width: 280 }}
        />
        <Button onClick={() => load()}>查询</Button>
      </Space>
      {users.length === 0 ? (
        <Text type="secondary">当前没有匹配的用户。</Text>
      ) : null}
      <Table
        rowKey="id"
        data={users}
        pagination={{ pageSize: 8, total: users.length, showTotal: (total: number) => `总用户数 ${total}` }}
        columns={[
          {
            title: '用户',
            render: (_: unknown, row: UserRow) => (
              <Space direction="vertical" size={2}>
                <Text bold>{row.username}</Text>
                <Text type="secondary">{row.name || row.id}</Text>
              </Space>
            ),
          },
          {
            title: '角色',
            render: (_: unknown, row: UserRow) =>
              row.is_admin ? <Tag color="arcoblue">管理员</Tag> : '社区用户',
          },
          {
            title: '状态',
            render: (_: unknown, row: UserRow) =>
              row.disabled ? <Tag color="red">已停用</Tag> : <Tag color="green">正常</Tag>,
          },
          { title: '注册时间', dataIndex: 'created_at', render: (value: string) => formatDateTime(value) },
          {
            title: '操作',
            render: (_: unknown, row: UserRow) =>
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
    </Card>
  );
};

export const ContentManagePage: React.FC<{ type: string; title: string }> = ({ type, title }) => {
  const { refreshKey, setLoading } = useAdminLoader();
  const [keyword, setKeyword] = React.useState('');
  const [items, setItems] = React.useState<ContentRow[]>([]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        apiUrl(`/api/v1/admin/content?type=${type}&q=${encodeURIComponent(keyword)}`),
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
  }, [keyword, setLoading, type]);

  React.useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const moderate = async (id: string, hidden: boolean) => {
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

  return (
    <Card title={title} extra={<Text type="secondary">支持搜索、隐藏和恢复</Text>}>
      <Space style={{ marginBottom: 16 }}>
        <Input.Search
          allowClear
          placeholder="搜索标题、内容或作者"
          value={keyword}
          onChange={setKeyword}
          onSearch={() => load()}
          style={{ width: 280 }}
        />
        <Button onClick={() => load()}>查询</Button>
      </Space>
      {items.length === 0 ? <Text type="secondary">当前没有匹配的内容。</Text> : null}
      <Table
        rowKey="id"
        data={items}
        pagination={{ pageSize: 8, total: items.length, showTotal: (total: number) => `共 ${total} 条` }}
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
            render: (_: unknown, row: ContentRow) =>
              row.hidden ? <Tag color="red">已隐藏</Tag> : <Tag color="green">公开</Tag>,
          },
          { title: '发布时间', dataIndex: 'created_at', width: 180, render: (value: string) => formatDateTime(value) },
          {
            title: '操作',
            width: 120,
            render: (_: unknown, row: ContentRow) => (
              <Button size="mini" status={row.hidden ? 'success' : 'danger'} onClick={() => moderate(row.id, !row.hidden)}>
                {row.hidden ? '恢复' : '隐藏'}
              </Button>
            ),
          },
        ]}
      />
    </Card>
  );
};
