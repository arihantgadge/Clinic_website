// The complaint register. What a patient said is never changed. Answers are added under it.
export const ABOUT = ['bill', 'treatment', 'waiting', 'staff', 'clean', 'other'];
const MAX_WORDS = 1500;
const MAX_NAME = 60;

export const loadComplaints = (store) => store.read('complaints', { complaints: [] }).complaints;
export const isSolved = (complaint) => Boolean(complaint.answers.at(-1)?.solved);

const tidy = (text) => (typeof text === 'string' ? text.trim().replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n') : '');

export function act(store, input, now) {
  const complaints = loadComplaints(store);
  const at = now.toISOString();
  const key = /^[\w-]{8,64}$/.test(input.key) ? input.key : undefined;
  const before = key && complaints.find((entry) => entry.key === key || entry.answers.some((answer) => answer.key === key));
  if (before) return { id: before.id };
  const words = tidy(input.words);
  if (!words || words.length > MAX_WORDS) return { error: 'words' };

  if (input.action === 'new') {
    const name = tidy(input.name).replace(/\n/g, ' ');
    if (name.length > MAX_NAME) return { error: 'name' };
    if (!ABOUT.includes(input.about)) return { error: 'about' };
    const id = complaints.length + 1;
    complaints.push({ id, at, key, about: input.about, name, words, answers: [] });
    store.write('complaints', { complaints });
    return { id };
  }
  if (input.action === 'answer') {
    const complaint = complaints.find((entry) => entry.id === input.id);
    if (!complaint) return { error: 'missing' };
    complaint.answers.push({ at, key, words, solved: input.solved === true });
    store.write('complaints', { complaints });
    return { id: complaint.id };
  }
  return { error: 'action' };
}
