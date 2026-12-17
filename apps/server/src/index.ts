import { createApp, createServices } from './app.ts';
import { openDatabase } from './db/index.ts';
import { env, pushEnabled } from './env.ts';

const db = openDatabase(env.databasePath);
const services = createServices({ db });
const app = createApp({ db, corsOrigin: env.corsOrigin }, services);

app.listen({ port: env.port, hostname: '0.0.0.0' });

// Varredura leve de tempo limite (uma query indexada a cada N ms).
const sweep = setInterval(() => {
  try {
    const r = services.rooms.sweepTimeouts();
    if (r.expired || r.warned) console.log(`[timeouts] expirados=${r.expired} avisados=${r.warned}`);
  } catch (err) {
    console.error('[timeouts]', err);
  }
}, env.timeoutSweepMs);

console.log(
  `🎲 jogos server em http://localhost:${env.port}/api  (db=${env.databasePath}, push=${pushEnabled ? 'on' : 'off'})`,
);

function shutdown(signal: string) {
  console.log(`[server] ${signal} recebido, encerrando…`);
  clearInterval(sweep);
  void app.stop?.();
  db.close();
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
