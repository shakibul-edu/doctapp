import { apiUrl } from '@/config/api';
import { clearTokens, loadTokens, saveTokens } from '@/storage/tokens';
import { ApiError, ApiErrorPayload, AuthenticatedUser, AuthTokens } from '@/types/auth';

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  isRefreshRequest?: boolean;
  skipAuth?: boolean;
  timeoutMs?: number;
  onUploadProgress?: (progress: number) => void;
};

let refreshPromise: Promise<AuthTokens | null> | null = null;
let onRefreshFailure: (() => void) | null = null;

export function setRefreshFailureHandler(handler: (() => void) | null): void {
  onRefreshFailure = handler;
}

async function parseResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  return parseResponseText(text, response.headers.get('content-type'));
}

function parseResponseText(text: string, contentType: string | null): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    if (contentType?.toLowerCase().includes('text/html') || /<!doctype html|<html[\s>]/i.test(text)) {
      return { detail: 'The server encountered an error. Please try again.' };
    }
    return { detail: text };
  }
}

function sendFormDataWithProgress(
  url: string,
  method: string,
  headers: Headers,
  body: FormData,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  onUploadProgress: (progress: number) => void,
): Promise<{ status: number; payload: unknown }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.timeout = timeoutMs;
    headers.forEach((value, key) => xhr.setRequestHeader(key, value));
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    const abort = () => xhr.abort();
    signal?.addEventListener('abort', abort, { once: true });
    const cleanup = () => signal?.removeEventListener('abort', abort);

    xhr.onload = () => {
      cleanup();
      onUploadProgress(100);
      resolve({
        status: xhr.status,
        payload: parseResponseText(xhr.responseText, xhr.getResponseHeader('content-type')),
      });
    };
    xhr.onerror = () => {
      cleanup();
      reject(new ApiError(0, { detail: 'Unable to connect to the server. Check your network connection.' }));
    };
    xhr.ontimeout = () => {
      cleanup();
      reject(new ApiError(408, { detail: 'The request timed out. Please try again.' }));
    };
    xhr.onabort = () => {
      cleanup();
      reject(signal?.aborted ? new Error('The request was cancelled.') : new ApiError(0, { detail: 'Unable to connect to the server. Check your network connection.' }));
    };
    if (signal?.aborted) {
      xhr.abort();
      return;
    }
    xhr.send(body);
  });
}

async function refreshTokens(): Promise<AuthTokens | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const current = await loadTokens();
      if (!current) return null;
      const response = await fetch(apiUrl('/accounts/token/refresh/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: current.refresh }),
      });
      if (!response.ok) return null;
      const payload = (await parseResponse(response)) as Partial<AuthTokens>;
      if (!payload.access) return null;
      const next = { access: payload.access, refresh: payload.refresh ?? current.refresh };
      await saveTokens(next);
      return next;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function request<T>(path: string, options: RequestOptions = {}, retry = true): Promise<T> {
  const { isRefreshRequest, skipAuth, body, headers, timeoutMs = 20_000, onUploadProgress, ...init } = options;
  const requestHeaders = new Headers(headers);
  if (!(body instanceof FormData)) requestHeaders.set('Content-Type', 'application/json');
  if (!skipAuth) {
    const tokens = await loadTokens();
    if (tokens) requestHeaders.set('Authorization', `Bearer ${tokens.access}`);
  }


  const timeoutController = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const abortFromExternalSignal = () => timeoutController.abort();
  init.signal?.addEventListener('abort', abortFromExternalSignal, { once: true });
  if (init.signal?.aborted) timeoutController.abort();

  timeoutId = setTimeout(() => {
    timeoutController.abort();
  }, timeoutMs);

  let response: Response | null = null;
  let uploadResponse: { status: number; payload: unknown } | null = null;
  try {
    if (body instanceof FormData && onUploadProgress) {
      uploadResponse = await sendFormDataWithProgress(
        apiUrl(path),
        init.method ?? 'GET',
        requestHeaders,
        body,
        timeoutMs,
        timeoutController.signal,
        onUploadProgress,
      );
    } else {
      response = await fetch(apiUrl(path), {
        ...init,
        signal: timeoutController.signal,
        method: init.method ?? 'GET',
        headers: requestHeaders,
        body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
      });
    }
  } catch (error) {
    if (timeoutController.signal.aborted && !init.signal?.aborted) {
      throw new ApiError(408, { detail: 'The request timed out. Please try again.' });
    }
    if (init.signal?.aborted) {
      throw error;
    }
    throw new ApiError(0, { detail: 'Unable to connect to the server. Check your network connection.' });
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    init.signal?.removeEventListener('abort', abortFromExternalSignal);
  }

  const status = response?.status ?? uploadResponse!.status;
  if (status === 401 && retry && !isRefreshRequest && !skipAuth) {
    const tokens = await refreshTokens();
    if (tokens) return request<T>(path, options, false);
    await clearTokens();
    onRefreshFailure?.();
  }

  const payload = uploadResponse?.payload ?? (response ? await parseResponse(response) : null);
  if ((response && !response.ok) || (uploadResponse && status >= 400)) {
    throw new ApiError(status, payload as ApiErrorPayload);
  }
  return payload as T;
}

export const api = {
  health: () => request<{ status?: string }>('/health/', { skipAuth: true }),
  register: (body: Record<string, unknown>) =>
    request<Partial<Pick<AuthenticatedUser, 'account_status'>>>('/accounts/register/', { method: 'POST', body, skipAuth: true }),
  login: (body: { email: string; password: string }) => request<AuthTokens>('/accounts/login/', { method: 'POST', body, skipAuth: true }),
  refresh: () => refreshTokens(),
  logout: async () => {
    const current = await loadTokens();
    try {
      await request('/accounts/logout/', {
        method: 'POST',
        body: current ? { refresh: current.refresh } : {},
      });
    } finally {
      await clearTokens();
    }
  },
  me: () => request<import('@/types/auth').AuthenticatedUser>('/accounts/me/'),
  updateMe: (body: Record<string, unknown> | FormData) =>
    request<import('@/types/auth').AuthenticatedUser>('/accounts/me/', { method: 'PATCH', body }),
  changePassword: (body: { old_password: string; new_password: string }) =>
    request('/accounts/change-password/', { method: 'POST', body }),
  passwordReset: (body: { email: string }) =>
    request('/accounts/password-reset/', { method: 'POST', body, skipAuth: true }),
  passwordResetConfirm: (body: { uid: string; token: string; new_password: string }) =>
    request('/accounts/password-reset/confirm/', { method: 'POST', body, skipAuth: true }),
};

export { saveTokens };
