import React from 'react';
import {
  Calendar,
  Card,
  Button,
  Input,
  Tag,
  Tabs,
} from '@arco-design/web-react';
import {
  IconEmpty,
  IconSearch,
} from '@arco-design/web-react/icon';
import { AdminRail } from '../AdminRail';

type Notif = {
  id: string;
  title: string;
  timeText: string;
  content: string;
  read: boolean;
  archived: boolean;
};

const mockNotifs: Notif[] = [
  {
    id: 'n1',
    title: '系统更新',
    timeText: '7小时前',
    content: '已发布一项新功能（mock）：提升了整体性能与稳定性。',
    read: false,
    archived: false,
  },
  {
    id: 'n2',
    title: '草稿已保存',
    timeText: '3小时前',
    content: '你最近一次编辑的内容已保存为草稿（mock）。',
    read: true,
    archived: false,
  },
  {
    id: 'n3',
    title: '归档通知',
    timeText: '昨天',
    content: '这是一条已归档的通知（mock）。',
    read: true,
    archived: true,
  },
];

export const NotificationsPage: React.FC = () => {
  const [notifs, setNotifs] = React.useState<Notif[]>(mockNotifs);
  const [activeTab, setActiveTab] = React.useState<'all' | 'unread' | 'archived'>('all');

  const counts = React.useMemo(() => {
    const total = notifs.length;
    const unread = notifs.filter((n) => !n.read && !n.archived).length;
    const archived = notifs.filter((n) => n.archived).length;
    return { total, unread, archived };
  }, [notifs]);

  const tagFilters = ['YesOPC', '三创坛', '一起编', 'app开发'];
  const calendarLocale = {
    formatMonth: 'YYYY 年 MM 月',
    formatYear: 'YYYY 年',
  };

  const visibleNotifs = React.useMemo(() => {
    if (activeTab === 'unread') return notifs.filter((n) => !n.read && !n.archived);
    if (activeTab === 'archived') return notifs.filter((n) => n.archived);
    return notifs;
  }, [activeTab, notifs]);

  const markRead = (id: string) => {
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, read: true, archived: false } : n)));
  };

  const archive = (id: string) => {
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, archived: true, read: true } : n)));
  };

  return (
    <div className="admin-page">
      <AdminRail />

      <aside className="admin-sidebar">
        <div className="sidebar-search">
          <Input size="mini" allowClear prefix={<IconSearch />} placeholder="搜索备忘录" />
        </div>

        <div className="sidebar-calendar-wrap">
          <Calendar className="admin-mini-calendar" locale={calendarLocale} />
        </div>

        <div className="sidebar-label-block">
          <div className="sidebar-label-title">标签</div>
          <div className="sidebar-tags">
            {tagFilters.map((t) => (
              <Tag key={t} bordered={false} color="gray">
                #{t}
              </Tag>
            ))}
          </div>
        </div>
      </aside>

      <main className="admin-content">
        <Card className="composer-card" bordered>
          <div className="notification-title" style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
            通知
          </div>

          <Tabs
            type="line"
            size="default"
            defaultActiveTab="all"
            activeTab={activeTab}
            onChange={(key) => setActiveTab(key as any)}
          >
            <Tabs.TabPane key="all" title={`全部 (${counts.total})`} />
            <Tabs.TabPane key="unread" title={`未读 (${counts.unread})`} />
            <Tabs.TabPane key="archived" title={`已归档 (${counts.archived})`} />
          </Tabs>

          {/* 用 activeTab 渲染内容，避免 Tabs children 结构不同导致类型问题 */}
          {visibleNotifs.length === 0 ? (
            <div
              style={{
                marginTop: 12,
                minHeight: 420,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconEmpty style={{ fontSize: 32, marginBottom: 8, opacity: 0.85 }} />
              <div style={{ fontSize: 12, color: '#9aa3af' }}>未找到任何数据。</div>
            </div>
          ) : (
            <div className="notification-list" style={{ marginTop: 12 }}>
              {visibleNotifs.map((n) => (
                <Card key={n.id} className="note-card" bordered style={{ marginBottom: 10 }}>
                  <div className="note-head">
                    <span className="note-time">{n.timeText}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Tag size="small" color={n.archived ? 'blue' : n.read ? 'gray' : 'orange'}>
                        {n.archived ? '已归档' : n.read ? '已读' : '未读'}
                      </Tag>
                      {!n.archived && !n.read ? (
                        <Button size="mini" type="secondary" onClick={() => markRead(n.id)}>
                          标为已读
                        </Button>
                      ) : null}
                      {!n.archived ? (
                        <Button size="mini" type="secondary" onClick={() => archive(n.id)}>
                          归档
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <div className="note-body">
                    <div style={{ fontWeight: 600, marginBottom: 6 }}>{n.title}</div>
                    {n.content}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
};

