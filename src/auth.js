// Staff sign in with one PIN. Good enough for a demo on the clinic's own Wi-Fi.
// Before the site goes on the internet, give each staff member their own account.
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const SESSION_MS = 12 * 60 * 60 * 1000;
const LOCK_MS = 5 * 60 * 1000;
const MAX_TRIES = 5;

const same = (a, b) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

// chosen: a PIN given from outside, for a host where nobody can open the file.
export function createAuth(store, chosen = null) {
  const sessions = new Map();
  const tries = new Map();

  // Made on first run, so no two copies of the site share a PIN.
  function pin() {
    if (chosen) return chosen;
    const saved = store.read('staff', {});
    if (saved.pin) return String(saved.pin);
    const made = String(randomInt(100000, 1000000));
    store.write('staff', { pin: made });
    return made;
  }

  return {
    pin,
    signIn(given, address, now) {
      const record = tries.get(address) ?? { count: 0, until: 0 };
      if (record.until > now) return { wait: Math.ceil((record.until - now) / 60_000) };
      if (!same(given, pin())) {
        record.count++;
        if (record.count >= MAX_TRIES) Object.assign(record, { count: 0, until: now + LOCK_MS });
        tries.set(address, record);
        return record.until > now ? { wait: LOCK_MS / 60_000 } : { wrong: true };
      }
      tries.delete(address);
      const token = randomBytes(24).toString('base64url');
      sessions.set(token, now + SESSION_MS);
      return { token, maxAge: SESSION_MS / 1000 };
    },
    signedIn(token, now) {
      const until = sessions.get(token);
      if (until > now) return true;
      sessions.delete(token);
      return false;
    },
    signOut: (token) => sessions.delete(token),
  };
}
