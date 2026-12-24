import React from 'react';
import { Dropdown, Menu, Message } from '@arco-design/web-react';
import {
  IconEdit,
  IconExport,
  IconFile,
  IconFire,
  IconNotification,
  IconSafe,
  IconUser,
} from '@arco-design/web-react/icon';
import { useLocation, useNavigate } from 'react-router-dom';
import { clearAdminSession } from './auth';

const items = [
  { path: '/', title: '审核', icon: IconSafe },
  { path: '/notes', title: '动态', icon: IconFire },
  { path: '/articles', title: '文章', icon: IconEdit },
  { path: '/files', title: '文件', icon: IconFile },
  { path: '/notifications', title: '通知', icon: IconNotification },
] as const;

export const AdminRail: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const profileMenu = (
    <Menu className="rail-avatar-menu" style={{ width: 220 }}>
      <Menu.Item
        key="logout"
        onClick={() => {
          clearAdminSession();
          Message.success('已退出登录');
          navigate('/login');
        }}
      >
        <IconExport style={{ marginRight: 10 }} />
        退出登录
      </Menu.Item>
    </Menu>
  );

  return (
    <aside className="admin-rail">
      <div className="rail-top">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.path === '/' ? pathname === '/' : pathname === item.path;
          return (
            <button
              key={item.path}
              className={`rail-btn ${active ? 'rail-btn-active' : ''}`}
              type="button"
              title={item.title}
              onClick={() => navigate(item.path)}
            >
              <Icon style={{ fontSize: 22 }} />
            </button>
          );
        })}
      </div>
      <div className="rail-avatar-anchor">
        <Dropdown
          trigger="click"
          droplist={profileMenu}
          position="tr"
          getPopupContainer={(node) => (node.closest('.rail-avatar-anchor') as Element) || document.body}
        >
          <button className="rail-btn rail-bottom" type="button" title="我的">
            <IconUser style={{ fontSize: 22 }} />
          </button>
        </Dropdown>
      </div>
    </aside>
  );
};
