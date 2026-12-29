// The people of the clinic. Each signs in with a PIN of their own.
// A doctor sees and changes everything. Staff see the day, the queue and the messages, and bills only when a doctor allows it.
import { randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const SESSION_MS = 12 * 60 * 60 * 1000;
const LOCK_MS = 5 * 60 * 1000;
const MAX_TRIES = 5;
const MAX_PEOPLE = 20;
const slowly = promisify(scrypt);

const same = (a, b) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};
// A PIN is kept in a form that nobody can turn back into the PIN.
export async function locked(pin, salt = randomBytes(16).toString('hex')) {
  return { salt, key: (await slowly(pin, salt, 32)).toString('hex') };
}
export const opens = async (pin, { salt, key }) => Boolean(key) && same((await locked(pin, salt)).key, key);

/* What staff may do. Everything that is not here is for doctors. */

const FOR_STAFF = ['today', 'new', 'queue', 'trial', 'messages', 'more'];
const BILLS = ['bills', 'day'];
export const mayOpen = (person, page, clinic) => person.role === 'doctor' || FOR_STAFF.includes(page) || (clinic.staffBills === true && BILLS.includes(page));
// The page that each button belongs to.
const PAGE_OF = { visits: 'today', queue: 'queue', messages: 'messages', chats: 'messages', patient: 'today', chat: 'assistant' };
export const mayDo = (person, action, clinic) => mayOpen(person, PAGE_OF[action] ?? action, clinic);

// given: PINs from outside, for a host where nobody can open the file: { doctor, staff }. They belong to the first doctor and the first of the staff.
export function createAuth(store, given = {}) {
  const sessions = new Map();
  const tries = new Map();

  // Eight digits: nobody gets through them by trying, not even with many computers.
  const fresh = (all) => {
    const made = String(randomInt(10_000_000, 100_000_000));
    return all.some(({ pin }) => String(pin) === made) ? fresh(all) : made;
  };
  // staff.json. The first PINs are made here and can be read in the file, so that they can be handed over. One that was changed cannot.
  function people() {
    const saved = store.read('staff', {});
    const { doctors } = store.read('clinic');
    const before = saved.people ?? [];
    // An older file had one PIN for everybody. It opened everything, so it goes to the first doctor.
    const old = saved.people ? null : saved.pin;
    const list = [];
    doctors.forEach(({ id, name }, i) => {
      const known = before.find((one) => one.role === 'doctor' && one.id === id);
      list.push(known ? { ...known, name: name.en } : { id, role: 'doctor', name: name.en, pin: (i === 0 && old && String(old)) || fresh([...before, ...list]) });
    });
    list.push(...before.filter(({ role }) => role === 'staff'));
    if (!saved.people) list.push({ id: 's1', role: 'staff', name: null, pin: fresh(list) });
    if (JSON.stringify(list) !== JSON.stringify(before)) store.write('staff', { people: list });
    return list;
  }
  const change = (edit) => store.write('staff', { people: edit(people()) });
  const forget = (id, but) => { for (const [token, session] of sessions) if (session.id === id && token !== but) sessions.delete(token); };
  // The first doctor, and the login of the staff that was made here. One that a doctor added has a PIN of its own.
  const givenTo = (list, one) => (one === list.find(({ role }) => role === one.role) && (one.role === 'doctor' || one.pin) && given[one.role]) || null;

  return {
    // For the page with the logins: who there is, without their PINs.
    people: () => { const list = people(); return list.map((one) => ({ id: one.id, role: one.role, name: one.name, first: Boolean(one.pin) && !givenTo(list, one), outside: Boolean(givenTo(list, one)) })); },

    async signIn(role, typed, address, now) {
      const record = tries.get(address) ?? { count: 0, until: 0 };
      if (record.until > now) return { wait: Math.ceil((record.until - now) / 60_000) };
      const list = people();
      let person = null;
      for (const one of list) {
        if (one.role !== role) continue;
        const outside = givenTo(list, one);
        if (outside ? same(typed, outside) : one.pin ? same(typed, String(one.pin)) : await opens(typed, one)) person = one;
      }
      if (!person) {
        record.count++;
        if (record.count >= MAX_TRIES) Object.assign(record, { count: 0, until: now + LOCK_MS });
        tries.set(address, record);
        return record.until > now ? { wait: LOCK_MS / 60_000 } : { wrong: true };
      }
      tries.delete(address);
      const token = randomBytes(24).toString('base64url');
      sessions.set(token, { id: person.id, until: now + SESSION_MS });
      return { token, maxAge: SESSION_MS / 1000 };
    },
    // Who is it? null for somebody who is not signed in.
    who(token, now) {
      const session = sessions.get(token);
      const person = session?.until > now && people().find(({ id }) => id === session.id);
      if (person) return { id: person.id, role: person.role, name: person.name };
      sessions.delete(token);
      return null;
    },
    signOut: (token) => sessions.delete(token),

    /* What a doctor changes. A new PIN is shown once, and everybody who used the old one is signed out. */

    async add(name) {
      const list = people();
      if (list.length >= MAX_PEOPLE) return { error: 'full' };
      let n = 1;
      while (list.some(({ id }) => id === `s${n}`)) n++;
      const pin = fresh(list);
      const secret = await locked(pin);
      change((all) => [...all, { id: `s${n}`, role: 'staff', name, ...secret }]);
      return { id: `s${n}`, pin };
    },
    async renew(id, token) {
      const list = people();
      const person = list.find((one) => one.id === id);
      if (!person) return { error: 'missing' };
      if (givenTo(list, person)) return { error: 'outside' };
      const pin = fresh(list);
      const secret = await locked(pin);
      change((all) => all.map((one) => (one.id === id ? { id, role: one.role, name: one.name, ...secret } : one)));
      forget(id, token);
      return { id, pin };
    },
    remove(id) {
      if (!people().some((one) => one.id === id && one.role === 'staff')) return { error: 'missing' };
      change((all) => all.filter((one) => one.id !== id));
      forget(id);
      return { id };
    },
  };
}
