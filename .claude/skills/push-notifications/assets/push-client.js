const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isStandalone = () =>
  navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const supported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function registerWorker() {
  if ('serviceWorker' in navigator) return navigator.serviceWorker.register('/sw.js');
}

// 'needs-install' | 'unsupported' | 'denied' | 'ready' | 'subscribed'
export async function pushState() {
  if (isIOS() && !isStandalone()) return 'needs-install';
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'subscribed' : 'ready';
}

function keyBytes(base64url) {
  const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function send(method, sub) {
  const res = await fetch('/api/push/subscription', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sub),
  });
  if (!res.ok) throw new Error(`Subscription ${method} failed: ${res.status}`);
}

// Call straight from a click handler.
export async function enablePush(vapidPublicKey) {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: keyBytes(vapidPublicKey),
  });
  await send('POST', sub);
  return true;
}

// Call on each launch so the server holds the current subscription.
export async function syncPush() {
  if (!supported() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) await send('POST', sub);
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  await send('DELETE', sub);
  await sub.unsubscribe();
}
