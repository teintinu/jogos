import { useSyncExternalStore } from 'react';

export interface Toast {
  id: number;
  text: string;
  href?: string;
  /** 'warn' = jogada proibida (destaque em vermelho). */
  kind?: 'info' | 'warn';
}

let toasts: Toast[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

export function showToast(text: string, href?: string, ttlMs = 6000, kind: Toast['kind'] = 'info') {
  const t: Toast = { id: ++seq, text, href, kind };
  toasts = [...toasts, t].slice(-4);
  emit();
  setTimeout(() => dismissToast(t.id), ttlMs);
}

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => toasts,
  );
}

let lastWarn = { text: '', at: 0 };
/**
 * Avisa que a jogada não é permitida (toast vermelho, curto). Repetir o mesmo aviso em
 * sequência (cliques seguidos) não empilha toasts.
 */
export function warnMove(reason: string) {
  const now = Date.now();
  if (reason === lastWarn.text && now - lastWarn.at < 1500) return;
  lastWarn = { text: reason, at: now };
  toasts = toasts.filter((t) => t.kind !== 'warn'); // só um aviso de jogada por vez
  showToast(`🚫 ${reason}`, undefined, 3500, 'warn');
}
