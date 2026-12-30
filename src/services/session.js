// Every request goes through here. The session is an HttpOnly cookie the browser
// adds by itself, so no name, role or token is ever sent or stored by the app.
export const API_BASE = import.meta.env.VITE_API_URL || '';

export async function api(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api/v1${path}`, {
      method, signal, credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (cause) {
    throw Object.assign(new Error('The hospital server can’t be reached right now.', { cause }), { offline: true });
  }
  const data = await res.json().catch(() => null);
  // A proxy with nothing behind it answers with an empty 5xx.
  if (!data && res.status >= 500) throw Object.assign(new Error('The hospital server can’t be reached right now.'), { offline: true });
  if (res.status === 401) sessionEnded(path);
  if (!res.ok) throw Object.assign(new Error(data?.detail || 'That didn’t work. Please try again.'), { status: res.status, data });
  return data;
}

/** Tells the app to go back to sign-in when the server no longer knows this session. */
export function sessionEnded(path = '') {
  if (!path.startsWith('/auth/')) window.dispatchEvent(new Event('kduracare:session_ended'));
}
