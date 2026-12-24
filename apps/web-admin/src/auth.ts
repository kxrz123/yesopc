export const AUTH_KEY = 'yesopc_admin_logged_in';
export const AUTH_TOKEN_KEY = 'yesopc_admin_token';

export const apiBase = String(import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

export function apiUrl(path: string) {
  return apiBase ? `${apiBase}${path}` : path;
}

export function authHeaders(): Record<string, string> {
  const token = localStorage.getItem(AUTH_TOKEN_KEY) || '';
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function clearAdminSession() {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export async function fetchAdminMe() {
  const token = localStorage.getItem(AUTH_TOKEN_KEY) || '';
  if (!token) return null;
  const res = await fetch(apiUrl('/api/v1/auth/me'), { headers: authHeaders() });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data?.is_admin) return null;
  return data as { id: string; username: string; is_admin: boolean };
}
