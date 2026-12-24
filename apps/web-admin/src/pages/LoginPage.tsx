import React from 'react';
import { Button, Card, Form, Input, Message, Typography } from '@arco-design/web-react';
import { IconUser } from '@arco-design/web-react/icon';
import { useNavigate } from 'react-router-dom';

const { Title, Paragraph } = Typography;
const AUTH_KEY = 'yesopc_admin_logged_in';
const AUTH_TOKEN_KEY = 'yesopc_admin_token';
const apiBase = String(import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loginLoading, setLoginLoading] = React.useState(false);

  const handleLogin = async () => {
    const values = await form.validate();
    const username = String(values?.username ?? '').trim();
    const password = String(values?.password ?? '').trim();
    setLoginLoading(true);
    try {
      const path = '/api/v1/auth/login';
      const url = apiBase ? `${apiBase}${path}` : path;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        throw new Error(txt || `登录失败: ${res.status}`);
      }
      const data = await res.json();
      const token = String(data?.token || '');
      if (!token) {
        throw new Error('登录成功但未返回 token');
      }
      if (!data?.user?.is_admin) {
        throw new Error('该账号没有管理员权限');
      }
      localStorage.setItem(AUTH_KEY, '1');
      localStorage.setItem(AUTH_TOKEN_KEY, token);
      Message.success('登录成功');
      navigate('/');
    } catch (e) {
      Message.error(String(e));
    } finally {
      setLoginLoading(false);
    }
  };

  return (
    <div className="login-page">
      <Card className="login-card" bordered={false}>
        <div className="login-brand">
          <img src={`${import.meta.env.BASE_URL}logo/logo14.jpg`} alt="YesOPC" className="brand-logo" />
          <div>
            <Title heading={3} style={{ margin: 0 }}>
              YesOPC 后台
            </Title>
            <Paragraph className="header-paragraph">管理社区用户、内容与审核状态</Paragraph>
          </div>
        </div>

        <Form layout="vertical" form={form}>
          <Form.Item field="username" label="账号" rules={[{ required: true, message: '请输入账号' }]}>
            <Input placeholder="请输入账号" prefix={<IconUser />} />
          </Form.Item>
          <Form.Item field="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password placeholder="请输入密码" />
          </Form.Item>
          <Button long type="primary" size="large" loading={loginLoading} onClick={() => void handleLogin()}>
            登录后台
          </Button>
        </Form>
      </Card>
    </div>
  );
};
