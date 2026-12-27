// Where one token stands in the queue. The server uses this when it makes the page,
// and the page uses it again at every tap at the desk, so both always say the same.
const put = (sentence, values) => sentence.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole);
export const LAST_STAGES = ['turn', 'past', 'unknown'];
const ALMOST = 10; // Minutes on top of the way here.
const SOON = 15;

// words: the texts of the queue. num: writes a number in the language of the page. travel: minutes from home to the clinic.
export function placeOf({ issued, current, waiting, wait }, { token, travel = 0, words, num }) {
  const ahead = waiting.indexOf(token);
  if (current === token) return { stage: 'turn', title: words.turn, detail: words.turnBody };
  if (ahead < 0) return token > issued
    ? { stage: 'unknown', title: put(words.unknown, { n: num(token) }), detail: '' }
    : { stage: 'past', title: put(words.past, { n: num(token) }), detail: words.pastBody };
  if (ahead === 0) return { stage: 'near', title: words.next, detail: words.nextBody };
  const minutes = wait[ahead];
  const about = put(words.about, { n: num(minutes < 5 ? minutes : Math.round(minutes / 5) * 5) });
  const before = put(words.ahead, { n: num(ahead) });
  if (travel > 0 && minutes <= travel + ALMOST) return { stage: 'near', title: words.start, detail: `${words.startBody} ${before}, ${about.toLowerCase()}.` };
  return { stage: ahead === 1 || minutes <= SOON ? 'near' : 'waiting', title: before, detail: about };
}

// The numbers from the one inside up to yours: [{ token, look }], with { more } for the ones left out.
export function lineOf({ current, waiting }, token) {
  const at = waiting.indexOf(token);
  if (at < 0) return [];
  const before = waiting.slice(0, at);
  const plain = (list) => list.map((number) => ({ token: number, look: '' }));
  return [
    ...(current === null ? [] : [{ token: current, look: 'is-inside' }]),
    ...plain(before.slice(0, 1)),
    ...(before.length > 4 ? [{ more: before.length - 4 }] : []),
    ...plain(before.slice(1).slice(-3)),
    { token, look: 'is-you' },
  ];
}
