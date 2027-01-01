import axios from 'axios';
import { recordNetworkObservation } from './processObservations';

import { isTeamPreviewHost, resolveApiOrigin } from './apiEnvironment';
import { connectionMessage, diagnoseConnection, isNetworkFailure } from './networkDiagnostics';

const HTML_MARKER = '<!doctype html>';
const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
export const API_ORIGIN = resolveApiOrigin({
  hostname,
  development: import.meta.env.DEV,
  configured: import.meta.env.VITE_API_BASE_URL,
  vercelEnvironment: import.meta.env.VITE_STAFFROOM_VERCEL_ENV,
});
// Same-origin Vite/Vercel team proxies preserve the guest session cookies.
export const API_BASE_URL = import.meta.env.DEV || isTeamPreviewHost(hostname) ? '' : API_ORIGIN;

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const STORE_KEYS = {
  token: 'staffroom_token',
  user: 'staffroom_user',
  verificationEmail: 'staffroom_verification_email',
};

const clearAuthState = (shouldRedirect = false) => {
  sessionStorage.removeItem(STORE_KEYS.token);
  sessionStorage.removeItem(STORE_KEYS.user);
  localStorage.removeItem(STORE_KEYS.token);
  localStorage.removeItem(STORE_KEYS.user);
  localStorage.removeItem(STORE_KEYS.verificationEmail);
  sessionStorage.removeItem(STORE_KEYS.verificationEmail);

  if (shouldRedirect) {
    const currentPath = window.location.pathname;
    const authPages = ['/signin', '/signup', '/verify-email', '/internal-admin/activate'];

    if (!authPages.includes(currentPath)) {
      window.location.href = '/signin';
    }
  }
};

const getToken = () => {
  const sessionToken = sessionStorage.getItem(STORE_KEYS.token);
  if (sessionToken) return sessionToken;

  const legacyToken = localStorage.getItem(STORE_KEYS.token);
  if (legacyToken) {
    sessionStorage.setItem(STORE_KEYS.token, legacyToken);
    localStorage.removeItem(STORE_KEYS.token);
    return legacyToken;
  }

  return null;
};

const normalizeApiError = (error) => {
  const responseData = error?.response?.data ?? {};
  const errors = responseData?.errors ?? {};
  const message = responseData?.message ?? error?.message ?? 'Something went wrong.';
  const errorDetails = errors && typeof errors === 'object'
    ? Object.entries(errors)
        .filter(([, value]) => value !== undefined && value !== null && String(value).trim())
        .map(([field, value]) => `${field}: ${Array.isArray(value) ? value.join(', ') : value}`)
        .join('; ')
    : '';

  if (typeof message === 'string' && message.trim() && errorDetails) {
    return `${message}: ${errorDetails}`;
  }

  if (typeof message === 'string' && message.trim()) {
    return message;
  }

  if (errorDetails) {
    return errorDetails;
  }

  return 'Something went wrong.';
};

api.interceptors.request.use((config) => {
  const token = getToken();

  const publicAuth = /^\/(?:api\/)?auth\/(?:login|register|register_sch|verify-email|resend-verification|forgot-password|verify-reset-otp|reset-password)\/?$/.test(String(config.url || '').split('?')[0]);
  if (token && !publicAuth) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.headers && config.headers['Content-Type'] === 'application/json' && config.data && typeof config.data === 'object' && !(config.data instanceof FormData)) {
    config.data = JSON.stringify(config.data);
  }

  return config;
});

api.interceptors.response.use(
  (response) => {
    const contentType = String(response?.headers?.['content-type'] || '').toLowerCase();
    const responseText = typeof response?.data === 'string' ? response.data.trim().slice(0,  HTML_MARKER.length) : '';

    if (contentType.includes('text/html') || responseText === HTML_MARKER) {
      const htmlError = new Error('The API returned an HTML page instead of JSON.');
      htmlError.response = response;
      return Promise.reject(htmlError);
    }

    return response;
  },
  (error) => {
    const status = error?.response?.status;
    if (!error?.response && error?.config) recordNetworkObservation(error.config);

    if (status === 401) {
      clearAuthState(true);
    }

    if (status === 403) {
      const message = normalizeApiError(error);
      if (/expired|invalid token|unauthorized|missing token/i.test(message)) {
        clearAuthState(true);
      }
    }

    return Promise.reject(error);
  }
);

export const diagnoseLoginConnection = async (error) => {
  const result = await diagnoseConnection(error, {
    online: typeof navigator !== 'undefined' ? navigator.onLine : undefined,
    probe: async () => {
      // Separate instance: health probes never send user tokens or run auth interceptors.
      const response = await axios.get(`${API_BASE_URL}/health`, {
        timeout: 6000, headers: { Accept: 'application/json' }, validateStatus: () => true,
      });
      const body = response.data;
      return typeof body === 'object' && body !== null && response.status < 500;
    },
  });
  if (result) console.warn('Staffroom connection check', { state: result.state, code: error?.code || 'NETWORK', apiOrigin: API_ORIGIN, pageOrigin: typeof window !== 'undefined' ? window.location.origin : '' });
  return result;
};

export const apiErrorMessage = (error, fallback = 'Something went wrong.') => {
  if (!error) return fallback;
  if (isNetworkFailure(error)) return connectionMessage(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'unreachable');

  const responseData = error?.response?.data ?? {};
  const errors = responseData?.errors ?? {};
  const backendMessage = responseData?.message ?? error?.message ?? fallback;
  const errorDetails = errors && typeof errors === 'object'
    ? Object.entries(errors)
        .filter(([, value]) => value !== undefined && value !== null && String(value).trim())
        .map(([field, value]) => `${field}: ${Array.isArray(value) ? value.join(', ') : value}`)
        .join('; ')
    : '';

  if (typeof backendMessage === 'string' && backendMessage.trim() && errorDetails) {
    return `${backendMessage}: ${errorDetails}`;
  }

  if (typeof backendMessage === 'string' && backendMessage.trim()) {
    return backendMessage;
  }

  if (errorDetails) {
    return errorDetails;
  }

  return fallback;
};

export const normalizeApiResponse = (payload = {}) => ({
  success: Boolean(payload?.success ?? payload?.status ?? true),
  status: payload?.status ?? payload?.success ?? true,
  message: payload?.message ?? 'Request successful',
  data: payload?.data ?? payload ?? {},
  errors: payload?.errors ?? null,
});

export const unwrapResponse = (response) => response?.data ?? {};
export const getApiData = (response) => unwrapResponse(response)?.data ?? unwrapResponse(response) ?? {};
