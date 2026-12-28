// npm install web-push@^4   (ES module, named exports only)
import * as webpush from 'web-push';

const PUSH_HOSTS = [
  /(^|\.)push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)notify\.windows\.com$/,
];

// Check before saving: the server will later POST to this URL.
export function isValidSubscription(sub) {
  try {
    const url = new URL(sub.endpoint);
    return (
      url.protocol === 'https:' &&
      PUSH_HOSTS.some((h) => h.test(url.hostname)) &&
      typeof sub.keys?.p256dh === 'string' &&
      typeof sub.keys?.auth === 'string'
    );
  } catch {
    return false;
  }
}

export function configure(env = process.env) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
}

// `remove(endpoint)` deletes a dead subscription from your database.
export async function sendPush(subscriptions, payload, remove, send = webpush.sendNotification) {
  const results = await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await send(sub, JSON.stringify(payload), { TTL: 86400 });
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) await remove(sub.endpoint);
        else console.error('Push failed', err.statusCode, err.body);
        throw err;
      }
    })
  );
  const sent = results.filter((r) => r.status === 'fulfilled').length;
  return { sent, failed: results.length - sent };
}
