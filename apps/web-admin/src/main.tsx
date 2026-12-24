import React from 'react';
import ReactDOM from 'react-dom/client';
import '@arco-design/web-react/dist/css/arco.css';
import './styles.css';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { SocialNotesPage } from './pages/SocialNotesPage';
import { LoginPage } from './pages/LoginPage';
import { ArticlesPage } from './pages/ArticlesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { FilesPage } from './pages/FilesPage';
import { ContentManagePage, DashboardPage, UsersPage } from './pages/ModerationPage';
import { AdminShell } from './AdminShell';
import { clearAdminSession, fetchAdminMe } from './auth';

const ProtectedRoute: React.FC = () => {
  const [state, setState] = React.useState<'loading' | 'ok' | 'no'>('loading');

  React.useEffect(() => {
    let cancelled = false;
    fetchAdminMe()
      .then((me) => {
        if (cancelled) return;
        if (!me) {
          clearAdminSession();
          setState('no');
          return;
        }
        setState('ok');
      })
      .catch(() => {
        if (!cancelled) {
          clearAdminSession();
          setState('no');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === 'loading') {
    return <div className="moderation-loading">正在验证管理员身份…</div>;
  }
  if (state === 'no') {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
};

const LoginRoute: React.FC = () => {
  const [state, setState] = React.useState<'loading' | 'ok' | 'login'>('loading');

  React.useEffect(() => {
    let cancelled = false;
    fetchAdminMe()
      .then((me) => {
        if (!cancelled) setState(me ? 'ok' : 'login');
      })
      .catch(() => {
        if (!cancelled) setState('login');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === 'loading') {
    return <div className="moderation-loading">正在验证管理员身份…</div>;
  }
  if (state === 'ok') {
    return <Navigate to="/" replace />;
  }
  return <LoginPage />;
};

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter basename="/admin">
      <Routes>
        <Route path="/login" element={<LoginRoute />} />
        <Route
          element={
            <ProtectedRoute />
          }
        >
          <Route element={<AdminShell />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/manage/notes" element={<ContentManagePage type="note" title="动态" />} />
            <Route path="/manage/projects" element={<ContentManagePage type="project" title="项目" />} />
            <Route path="/manage/opportunities" element={<ContentManagePage type="opportunity" title="机会" />} />
            <Route path="/manage/comments" element={<ContentManagePage type="comment" title="评论" />} />
            <Route path="/manage/articles" element={<ContentManagePage type="article" title="文章" />} />
            <Route path="/notes" element={<SocialNotesPage />} />
            <Route path="/articles" element={<ArticlesPage />} />
            <Route path="/files" element={<FilesPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
