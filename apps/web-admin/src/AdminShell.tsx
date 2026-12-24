import React from 'react';
import { Button, Layout, Menu, Space, Tag, Typography } from '@arco-design/web-react';
import {
  IconApps,
  IconBook,
  IconCalendar,
  IconCommon,
  IconEdit,
  IconFile,
  IconFire,
  IconFolder,
  IconMessage,
  IconNotification,
  IconPoweroff,
  IconUserGroup,
} from '@arco-design/web-react/icon';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clearAdminSession, fetchAdminMe } from './auth';

const { Header, Sider, Content } = Layout;
const { Title, Paragraph } = Typography;

const menuItems = [
  { path: '/', label: '内容概览', icon: <IconApps /> },
  { path: '/users', label: '用户管理', icon: <IconUserGroup /> },
  { path: '/manage/notes', label: '动态', icon: <IconFire /> },
  { path: '/manage/projects', label: '项目', icon: <IconCommon /> },
  { path: '/manage/opportunities', label: '机会', icon: <IconCalendar /> },
  { path: '/manage/comments', label: '评论', icon: <IconMessage /> },
  { path: '/manage/articles', label: '文章', icon: <IconBook /> },
  { path: '/notes', label: '发布动态', icon: <IconEdit /> },
  { path: '/articles', label: '发布文章', icon: <IconFile /> },
  { path: '/files', label: '文件', icon: <IconFolder /> },
  { path: '/notifications', label: '通知', icon: <IconNotification /> },
] as const;

const pageMeta: Record<string, { title: string; desc: string }> = {
  '/': { title: 'YesOPC 平台后台', desc: '围绕用户、社区内容和审核状态，统一管理平台运营数据' },
  '/users': { title: '用户管理', desc: '查看社区账号，停用或恢复异常用户' },
  '/manage/notes': { title: '动态审核', desc: '查看并隐藏社区动态' },
  '/manage/projects': { title: '项目审核', desc: '查看并隐藏社区项目' },
  '/manage/opportunities': { title: '机会审核', desc: '查看并隐藏社区机会' },
  '/manage/comments': { title: '评论审核', desc: '查看并隐藏社区评论' },
  '/manage/articles': { title: '文章审核', desc: '查看并隐藏社区文章' },
  '/notes': { title: '发布动态', desc: '发布和管理后台动态内容' },
  '/articles': { title: '发布文章', desc: '编写、保存和发布文章' },
  '/files': { title: '文件', desc: '查看后台文件列表' },
  '/notifications': { title: '通知', desc: '查看后台通知' },
};

export const AdminRefreshContext = React.createContext({
  refreshKey: 0,
  refresh: () => {},
  loading: false,
  setLoading: (_value: boolean) => {},
});

export const AdminShell: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [username, setUsername] = React.useState('管理员');
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const meta = pageMeta[pathname] || pageMeta['/'];

  React.useEffect(() => {
    fetchAdminMe()
      .then((me) => {
        if (me?.username) setUsername(me.username);
      })
      .catch(() => {});
  }, []);

  const refresh = React.useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  return (
    <AdminRefreshContext.Provider value={{ refreshKey, refresh, loading, setLoading }}>
      <Layout className="admin-shell">
        <Sider width={240} className="admin-sider">
          <div className="brand-block">
            <img src={`${import.meta.env.BASE_URL}logo/logo14.jpg`} alt="YesOPC" className="brand-logo" />
            <div>
              <div className="brand-title">YesOPC 后台</div>
              <div className="brand-subtitle">统一管理用户与社区内容</div>
            </div>
          </div>
          <Menu
            selectedKeys={[pathname]}
            onClickMenuItem={(key) => navigate(String(key))}
            style={{ width: '100%' }}
          >
            {menuItems.map((item) => (
              <Menu.Item key={item.path}>
                <Space>
                  {item.icon}
                  {item.label}
                </Space>
              </Menu.Item>
            ))}
          </Menu>
        </Sider>

        <Layout>
          <Header className="admin-header">
            <div>
              <Title heading={4} style={{ margin: 0 }}>
                {meta.title}
              </Title>
              <Paragraph className="header-paragraph">{meta.desc}</Paragraph>
            </div>
            <Space>
              <Tag color="arcoblue">{username}</Tag>
              <Button onClick={refresh} loading={loading}>
                刷新数据
              </Button>
              <Button
                icon={<IconPoweroff />}
                onClick={() => {
                  clearAdminSession();
                  navigate('/login');
                }}
              >
                退出
              </Button>
            </Space>
          </Header>
          <Content className="admin-content">
            <Outlet />
          </Content>
        </Layout>
      </Layout>
    </AdminRefreshContext.Provider>
  );
};
