// A patient can open their visits on any phone, with their mobile number and a PIN they chose.
// An account holds only visits whose link its owner has opened. The number alone never brings anything up:
// anybody can type somebody else's number into a form.
import { createHash, randomBytes } from 'node:crypto';
import { locked, opens } from './auth.js';

const DAY = 24 * 60 * 60 * 1000;
const SESSION_MS = 90 * DAY;
const KEPT_MS = 400 * DAY; // As long as the names in the list of visits.
const LOCK_MS = 60 * 60 * 1000;
const MAX_TRIES = 6;
const MAX_CODES = 60;
const MAX_SESSIONS = 5;
const digest = (token) => createHash('sha256').update(token ?? '').digest('hex');

export const isPin = (text) => /^\d{6}$/.test(text ?? '');
// 111111, 123456, 654321 and the end of the own number are what others try first.
export function isSimple(pin, phone) {
  const steps = [...pin].slice(1).map((digit, i) => Number(digit) - Number(pin[i]));
  return steps.every((step) => step === steps[0] && Math.abs(step) <= 1) || phone.includes(pin);
}

export function createAccounts(store) {
  const load = () => store.read('accounts', { accounts: [] }).accounts;
  const save = (accounts) => store.write('accounts', { accounts });
  const find = (accounts, phone) => accounts.find((account) => account.phone === phone);
  const add = (account, codes) => { account.codes = [...new Set([...account.codes, ...codes])].slice(-MAX_CODES); };

  function enter(account, now) {
    const token = randomBytes(24).toString('base64url');
    Object.assign(account, { wrong: 0, until: 0, seen: now, sessions: [...account.sessions.filter(({ until }) => until > now), { token: digest(token), until: now + SESSION_MS }].slice(-MAX_SESSIONS) });
    return { token, maxAge: SESSION_MS / 1000 };
  }

  return {
    // From the page of a visit. codes: the visits this phone has the links of.
    async open({ phone, pin, codes }, now) {
      if (!isPin(pin)) return { error: 'pin' };
      const known = find(load(), phone);
      if (known) {
        const result = await this.signIn({ phone, pin }, now);
        if (!result.token) return { error: result.wait ? 'wait' : 'taken' };
        this.keep(result.token, codes, now);
        return result;
      }
      if (isSimple(pin, phone)) return { error: 'simple' };
      const secret = await locked(pin);
      const accounts = load();
      const account = { phone, ...secret, codes: [], sessions: [], wrong: 0, until: 0, seen: now };
      add(account, codes);
      const result = enter(account, now);
      save([...accounts.filter((other) => other.phone !== phone), account]);
      return result;
    },
    // Somebody who does not know the PIN learns nothing: a number without an account gets the same answer.
    async signIn({ phone, pin }, now) {
      const known = find(load(), phone);
      if (known?.until > now) return { wait: Math.ceil((known.until - now) / 60_000) };
      const right = await opens(pin ?? '', known ?? { salt: 'nobody', key: '0'.repeat(64) });
      const accounts = load();
      const account = find(accounts, phone);
      if (!account) return { wrong: true };
      if (right) {
        const result = enter(account, now);
        save(accounts);
        return result;
      }
      account.wrong += 1;
      if (account.wrong >= MAX_TRIES) Object.assign(account, { wrong: 0, until: now + LOCK_MS });
      save(accounts);
      return account.until > now ? { wait: LOCK_MS / 60_000 } : { wrong: true };
    },
    // Whose phone is it? null for somebody who is not signed in.
    of(token, now) {
      if (!token) return null;
      const mark = digest(token);
      const account = load().find(({ sessions }) => sessions.some((session) => session.token === mark && session.until > now));
      return account ? { phone: account.phone, codes: account.codes } : null;
    },
    // Visits that the signed in phone has booked or opened since.
    keep(token, codes, now) {
      const accounts = load();
      const mark = digest(token);
      const account = accounts.find(({ sessions }) => sessions.some((session) => session.token === mark));
      if (!account || codes.every((code) => account.codes.includes(code))) return;
      add(account, codes);
      account.seen = now;
      save(accounts);
    },
    signOut(token) {
      const mark = digest(token);
      const accounts = load();
      for (const account of accounts) account.sessions = account.sessions.filter((session) => session.token !== mark);
      save(accounts);
    },
    has: (phone) => Boolean(find(load(), phone)),
    // For somebody who has forgotten the PIN. They choose a new one on the page of their next visit.
    remove(phone) {
      const accounts = load();
      const left = accounts.filter((account) => account.phone !== phone);
      if (left.length === accounts.length) return { error: 'missing' };
      save(left);
      return {};
    },
    // Nobody used it for as long as visits are kept.
    forgetOld(now) {
      const accounts = load();
      const left = accounts.filter(({ seen }) => now - seen < KEPT_MS);
      if (left.length < accounts.length) save(left);
    },
  };
}
