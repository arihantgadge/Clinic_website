// The clinic's own number on WhatsApp's official service (Cloud API). It is used only when the clinic has put its
// keys in whatsapp.json. Without them, staff send the same messages with one tap from the Messages page.
// Checked against Meta's documentation on 26 December 2026. It has not been tried with a real number yet.
import { createHmac, timingSafeEqual } from 'node:crypto';

const API = 'https://graph.facebook.com/v27.0';
const BUTTONS = 3;
const BUTTON_LETTERS = 20;
const cut = (words, most) => [...words].slice(0, most).join('');

// keys: { token, phoneId, secret, verify, api } from whatsapp.json.
export function createWhatsApp(keys, { fetcher = fetch } = {}) {
  async function post(phone, message) {
    const response = await fetcher(`${keys.api ?? API}/${keys.phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${keys.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: `+91${phone}`, ...message }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`WhatsApp answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }

  // Up to three short choices become buttons. More, or longer ones, become a list.
  function shape({ text, options = [] }, choose) {
    if (!options.length) return { type: 'text', text: { preview_url: false, body: cut(text, 4096) } };
    const asButtons = options.length <= BUTTONS && options.every(({ title, more }) => !more && [...title].length <= BUTTON_LETTERS) && [...text].length <= 1024;
    const action = asButtons
      ? { buttons: options.map(({ id, title }) => ({ type: 'reply', reply: { id, title } })) }
      : { button: cut(choose, BUTTON_LETTERS), sections: [{ title: cut(choose, 24), rows: options.map(({ id, title, more }) => ({ id, title: cut(title, 24), ...(more && { description: cut(more, 72) }) })) }] };
    return { type: 'interactive', interactive: { type: asButtons ? 'button' : 'list', body: { text: cut(text, asButtons ? 1024 : 4096) }, action } };
  }

  return {
    // An answer in a chat the patient opened within the last 24 hours.
    reply: (phone, answer, choose) => post(phone, shape(answer, choose)),
    // A message the clinic starts. WhatsApp allows only templates it has approved; docs/whatsapp.md lists them.
    template: (phone, kind, lang, values) => post(phone, {
      type: 'template',
      template: {
        name: `clinic_${kind}`,
        language: { code: lang },
        components: [{ type: 'body', parameters: values.map((value) => ({ type: 'text', text: String(value).replace(/\s+/g, ' ') })) }],
      },
    }),
    // Meta calls this once, to see that the address is ours.
    verify: (query) => (query.get('hub.mode') === 'subscribe' && query.get('hub.verify_token') === keys.verify ? query.get('hub.challenge') : null),
    signed(body, header) {
      const ours = Buffer.from(`sha256=${createHmac('sha256', keys.secret).update(body).digest('hex')}`);
      const theirs = Buffer.from(header ?? '');
      return ours.length === theirs.length && timingSafeEqual(ours, theirs);
    },
  };
}

// The messages in one call from WhatsApp: [{ id, phone, name, words, choice, title }]. Only Indian mobiles are answered.
export function readCall(call) {
  const values = (call?.entry ?? []).flatMap((entry) => entry?.changes ?? []).filter((change) => change?.field === 'messages').map((change) => change.value ?? {});
  return values.flatMap(({ messages = [], contacts = [] }) => messages.flatMap((message) => {
    const phone = /^\+?91([6-9]\d{9})$/.exec(message.from ?? '')?.[1];
    if (!phone) return [];
    const tapped = message.interactive?.button_reply ?? message.interactive?.list_reply;
    const words = message.type === 'text' ? message.text?.body : message.type === 'button' ? message.button?.text : '';
    return [{ id: message.id, phone, name: contacts[0]?.profile?.name ?? '', words: String(words ?? '').slice(0, 1000), choice: tapped?.id ?? null, title: tapped?.title ?? '' }];
  }));
}
