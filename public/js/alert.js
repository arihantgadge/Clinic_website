// Alerts on this phone, for a token or for a visit. They come even when the page is closed.
export const canAlert = 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator;
const bytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));
const post = (body) => fetch('/api/alert', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const kept = async () => (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();

// what: { token, lang, link } or { visit, lang, link }. Says 'push', or 'refused' when the person said no, or 'page' when it cannot be done here.
export async function askAlert(key, what) {
  if (!canAlert) return 'page';
  if (await Notification.requestPermission() !== 'granted') return 'refused';
  const worker = await navigator.serviceWorker.ready;
  const subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  return (await post({ ...what, subscription })).ok ? 'push' : 'page';
}
export async function dropAlert(what) {
  const subscription = await kept();
  if (subscription) await post({ ...what, subscription, off: true }).catch(() => {});
}
export async function isAsked(what) {
  const subscription = canAlert && Notification.permission === 'granted' && await kept();
  if (!subscription) return false;
  const response = await post({ ...what, subscription, ask: true });
  return response.ok && (await response.json()).on;
}
