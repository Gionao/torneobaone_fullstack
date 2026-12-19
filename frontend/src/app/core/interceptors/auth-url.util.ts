import { environment } from '@env/environment';

const TOKEN_FREE_AUTH_PATHS = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/register-captain',
  '/auth/verify-email',
  '/auth/resend-verification',
  '/auth/forgot-password',
  '/auth/reset-password',
]);

const stripQueryAndHash = (url: string): string => url.split(/[?#]/, 1)[0];
const trimTrailingSlash = (value: string): string => value.replace(/\/+$/, '');

/**
 * Restituisce il percorso relativo alla root API (es. `/auth/login`, `/admin/squadre`)
 * se la richiesta è diretta al backend applicativo, altrimenti `null`.
 */
export function apiPathname(url: string): string | null {
  const cleanUrl = stripQueryAndHash(url);
  const configuredBase = trimTrailingSlash(environment.apiUrl);

  if (/^https?:\/\//i.test(cleanUrl)) {
    if (/^https?:\/\//i.test(configuredBase) && (cleanUrl === configuredBase || cleanUrl.startsWith(`${configuredBase}/`))) {
      return cleanUrl.slice(configuredBase.length) || '/';
    }
    const origin = globalThis.location?.origin;
    if (origin && cleanUrl.startsWith(`${origin}/`)) {
      return apiPathname(cleanUrl.slice(origin.length));
    }
    return null;
  }

  if (configuredBase.startsWith('/') && (cleanUrl === configuredBase || cleanUrl.startsWith(`${configuredBase}/`))) {
    return cleanUrl.slice(configuredBase.length) || '/';
  }
  if (cleanUrl === '/api' || cleanUrl.startsWith('/api/')) {
    return cleanUrl.slice('/api'.length) || '/';
  }
  return null;
}

export const isApiRequest = (url: string): boolean => apiPathname(url) !== null;

export const isAuthEndpoint = (url: string): boolean => {
  const path = apiPathname(url);
  return path === '/auth' || (path !== null && path.startsWith('/auth/'));
};

export const isTokenFreeAuthEndpoint = (url: string): boolean => {
  const path = apiPathname(url);
  return path !== null && TOKEN_FREE_AUTH_PATHS.has(path);
};
