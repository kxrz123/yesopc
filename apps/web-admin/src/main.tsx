import React from 'react';
import ReactDOM from 'react-dom/client';
import '@arco-design/web-react/dist/css/arco.css';
import './styles.css';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SocialNotesPage } from './pages/SocialNotesPage';
import { LoginPage } from './pages/LoginPage';
import { ArticlesPage } from './pages/ArticlesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { FilesPage } from './pages/FilesPage';
import { ModerationPage } from './pages/ModerationPage';
import { clearAdminSession, fetchAdminMe } from './auth';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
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
  return <>{children}</>;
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
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <ModerationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notes"
          element={
            <ProtectedRoute>
              <SocialNotesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/articles"
          element={
            <ProtectedRoute>
              <ArticlesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/files"
          element={
            <ProtectedRoute>
              <FilesPage />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<LoginRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
