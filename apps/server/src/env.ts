function num(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const env = {
  port: num(Bun.env.PORT, 3000),
  databasePath: Bun.env.DATABASE_PATH ?? './data/jogos.sqlite',
  corsOrigin: Bun.env.CORS_ORIGIN ?? '',
  timeoutSweepMs: num(Bun.env.TIMEOUT_SWEEP_MS, 5000),
  vapid: {
    publicKey: Bun.env.VAPID_PUBLIC_KEY ?? '',
    privateKey: Bun.env.VAPID_PRIVATE_KEY ?? '',
    subject: Bun.env.VAPID_SUBJECT ?? 'mailto:admin@example.com',
  },
} as const;

export const pushEnabled = Boolean(env.vapid.publicKey && env.vapid.privateKey);
