/* eslint-disable @typescript-eslint/no-explicit-any */

export interface TestResponse<T = any> {
  status: number;
  body: T;
}

interface RequestOptions {
  token?: string;
  body?: unknown;
}

/** A thin fetch wrapper: every call resolves, whatever the status. */
export class TestApi {
  constructor(private readonly base_url: string) {}

  get<T = any>(path: string, options?: RequestOptions) {
    return this.request<T>('GET', path, options);
  }

  post<T = any>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>('POST', path, { ...options, body });
  }

  patch<T = any>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>('PATCH', path, { ...options, body });
  }

  put<T = any>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>('PUT', path, { ...options, body });
  }

  delete<T = any>(path: string, options?: RequestOptions) {
    return this.request<T>('DELETE', path, options);
  }

  /** Plain fetch against the API — for bodies that are not JSON and for headers. */
  raw(path: string, init?: RequestInit): Promise<Response> {
    return fetch(`${this.base_url}${path}`, init);
  }

  async request<T = any>(
    method: string,
    path: string,
    { token, body }: RequestOptions = {},
  ): Promise<TestResponse<T>> {
    const headers: Record<string, string> = {};

    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetch(`${this.base_url}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();

    return { status: response.status, body: text ? JSON.parse(text) : null };
  }
}
