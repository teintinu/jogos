/**
 * Gera um par de chaves VAPID para Web Push.
 * Uso: bun run vapid   → cole as linhas no seu .env
 */
import webpush from 'web-push';

const { publicKey, privateKey } = webpush.generateVAPIDKeys();
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
