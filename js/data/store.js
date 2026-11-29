// Message store. For now it lives in this browser (localStorage) with a few seeded
// sample messages. The API is shaped so a real backend (e.g. Supabase) can replace it.
const KEY = 'nexus.v1';
const listeners = new Set();

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.messages) return s; } catch {}
  return null;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} listeners.forEach((fn) => fn()); }
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const ago = (min) => Date.now() - min * 60000;

function seed(name) {
  return {
    me: name,
    messages: [
      { id: uid(), from: 'NEXUS', to: name, subject: 'Welcome to the city', body: `Welcome, ${name}.\n\nThis is your Command Nexus. Messages sent to you appear here, and you can reply from this terminal. The public channel is open to everyone in the city.\n\n(These first messages are samples. Real messaging between people comes with accounts.)`, ts: ago(3), read: false },
      { id: uid(), from: 'Vega', to: name, subject: 'Meet at the Prism?', body: 'Heard the Newsroom screens got an upgrade. Want to check them out later?', ts: ago(42), read: false },
      { id: uid(), from: 'Orion', to: name, subject: 'Re: the plaza crystal', body: 'Have you noticed the plaza crystal pulse when you stand under it? Pretty sure it reacts to people.', ts: ago(180), read: true },
      { id: uid(), from: 'Lumen', to: '*', subject: 'Night market on the Concourse', body: 'Anyone else think Sector 05 should become a night market? Post ideas here.', ts: ago(25), read: true },
      { id: uid(), from: 'Kestrel', to: '*', subject: 'Best view in the city', body: 'Walk to the end of the Concourse and look up at the Spire. Trust me.', ts: ago(95), read: true },
      { id: uid(), from: 'NEXUS', to: '*', subject: 'Public channel is live', body: 'Anything posted here is visible to every citizen. Be excellent to each other.', ts: ago(300), read: true },
    ],
  };
}

let state = load();

export const store = {
  get me() { return state?.me ?? null; },
  setMe(name) {
    if (!state) state = seed(name);
    else if (state.me !== name) { state.messages.forEach((m) => { if (m.to === state.me) m.to = name; if (m.from === state.me) m.from = name; }); state.me = name; }
    save();
  },
  inbox() { return state.messages.filter((m) => m.to === state.me).sort((a, b) => b.ts - a.ts); },
  publicBoard() { return state.messages.filter((m) => m.to === '*').sort((a, b) => b.ts - a.ts); },
  sent() { return state.messages.filter((m) => m.from === state.me && m.to !== '*').sort((a, b) => b.ts - a.ts); },
  unread() { return this.inbox().filter((m) => !m.read).length; },
  thread(m) { // a message plus replies linked to it
    const root = m.replyTo ? state.messages.find((x) => x.id === m.replyTo) ?? m : m;
    return [root, ...state.messages.filter((x) => x.replyTo === root.id)].sort((a, b) => a.ts - b.ts);
  },
  markRead(id) { const m = state.messages.find((x) => x.id === id); if (m && !m.read) { m.read = true; save(); } },
  send({ to, subject, body, replyTo = null }) {
    const m = { id: uid(), from: state.me, to: to || '*', subject: subject || '(no subject)', body, ts: Date.now(), read: true, replyTo };
    state.messages.push(m); save(); return m;
  },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};
