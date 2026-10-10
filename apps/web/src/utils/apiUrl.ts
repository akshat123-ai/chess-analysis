/**
 * Resolves API base URL.
 * - When NEXT_PUBLIC_API_URL is configured (e.g. custom staging or remote host), uses it.
 * - When running in E2E tests (NEXT_PUBLIC_E2E === '1'), defaults to http://localhost:3001.
 * - In production behind reverse proxy, returns '' so requests use relative /api paths.
 * - In local development, defaults to http://localhost:3001.
 */
export function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, '');
  }
  if (process.env.NEXT_PUBLIC_E2E === '1') {
    return 'http://localhost:3001';
  }
  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
    return '';
  }
  return 'http://localhost:3001';
}
