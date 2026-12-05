import type { PlayerAction } from '../game/schemas';
import type { PublicView, TurnDebug } from '../game/types';

export interface Health {
  ok: boolean;
  providers: { id: string; label: string; available: boolean }[];
  default: string;
}

async function req<T>(url: string, init?: RequestInit, timeoutMs = 45000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal, headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(body.error || `HTTP ${res.status}`) as Error & { status?: number; view?: PublicView };
      err.status = res.status;
      err.view = body.view;
      throw err;
    }
    return body as T;
  } finally {
    clearTimeout(t);
  }
}

export const api = {
  health: () => req<Health>('/api/health', undefined, 8000),
  create: () => req<{ view: PublicView }>('/api/session', { method: 'POST' }),
  get: (id: string) => req<{ view: PublicView }>(`/api/session/${id}`),
  turn: (id: string, action: PlayerAction, version: number, provider: string, simulateFailure: boolean) =>
    req<{ view: PublicView; debug: TurnDebug }>(`/api/session/${id}/turn`, {
      method: 'POST',
      body: JSON.stringify({ action, version, provider, simulateFailure }),
    }),
};
