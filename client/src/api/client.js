const TOKEN_KEY = 'krikbuzz_token';
const USER_KEY = 'krikbuzz_user';

export function getApiBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (configured) return configured.replace(/\/+$/, '');
  return '';
}

export function getWsBaseUrl() {
  const configured = import.meta.env.VITE_WS_BASE_URL;
  if (configured) return configured.replace(/\/+$/, '');
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}`;
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuth(token, user) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);

    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage quota issues
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers
  });

  let data = null;
  let parseFailed = false;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      parseFailed = true;
      data = { error: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed (${res.status})`,
      res.status,
      data?.code || 'REQUEST_FAILED',
      data?.details
    );
  }

  if (parseFailed || data === null) {
    throw new ApiError(
      'Backend API returned an invalid response. Check VITE_API_BASE_URL configuration.',
      res.status || 502,
      'INVALID_API_RESPONSE'
    );
  }

  return data;
}

export const api = {
  health: () => request('/api/health'),
  wakeupHealth: ({ signal } = {}) => request('/health', { signal, cache: 'no-store' }),
  signup: (payload) =>
    request('/api/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),
  listMatches: () => request('/api/matches'),
  getMatch: (matchId) => request(`/api/matches/${encodeURIComponent(matchId)}`),
  getBalls: (matchId, since = 0) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/balls?since=${encodeURIComponent(since)}`),
  submitPrediction: (matchId, payload) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getMyPredictions: (matchId) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`),
  getLeaderboard: (matchId) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`),
  getChat: (matchId, limit = 60) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/chat?limit=${limit}`),
  postChat: (matchId, text) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
      method: 'POST',
      body: JSON.stringify({ text })
    }),
  askMatch: (matchId, question) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question })
    }),
  simulate: (matchId, payload = { action: 'ball' }) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
};
