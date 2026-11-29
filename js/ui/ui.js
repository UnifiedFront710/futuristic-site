// HTML overlays: comms terminal, news reader, prompts and toasts.
import { store } from '../data/store.js';
import { NEWS, CATS, FEED, feedLabel } from '../data/news.js';
import { fmtTime } from './screens.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class UI {
  constructor() {
    this.open = null; this.onClose = null;
    this.tab = 'inbox'; this.selected = null;
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => this.close()));
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.open) { e.preventDefault(); this.close(); } });
    $('#terminal .tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) this.#termTab(b.dataset.tab); });
    $('#news-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) this.#newsCat(b.dataset.cat); });
    store.onChange(() => { if (this.open === 'terminal') this.#renderList(); this.#badge(); });
  }

  get isOpen() { return !!this.open; }

  openTerminal(tab = 'inbox') {
    this.#show('terminal'); $('#term-me').textContent = store.me; this.selected = null; this.#termTab(tab); this.#badge();
  }
  openNews(cat = 'world') { this.#show('newsreader'); this.#newsCat(cat); }

  #show(id) { this.close(true); this.open = id; $('#' + id).hidden = false; }
  close(silent = false) {
    if (!this.open) return; $('#' + this.open).hidden = true; this.open = null;
    if (!silent) this.onClose?.();
  }

  /* ----- terminal ----- */
  #badge() { const n = store.unread(); $('#inbox-count').textContent = n || ''; }
  #termTab(tab) {
    this.tab = tab;
    document.querySelectorAll('#terminal .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'compose') { this.selected = null; this.#renderList(); this.#compose(); return; }
    this.selected = null; this.#renderList();
    const first = this.#items()[0]; if (first && innerWidth > 720) this.#select(first.id); else this.#emptyView();
  }
  #items() { return this.tab === 'public' ? store.publicBoard() : this.tab === 'sent' ? store.sent() : this.tab === 'compose' ? [] : store.inbox(); }
  #renderList() {
    const ul = $('#msg-list'); const items = this.#items(); const me = store.me;
    if (this.tab === 'compose') { ul.innerHTML = `<li class="empty">Write to a callsign, or post to the public channel.</li>`; return; }
    ul.innerHTML = items.length ? items.map((m) => `
      <li data-id="${m.id}" class="${m.id === this.selected ? 'active' : ''} ${!m.read && m.to === me ? 'unread' : ''}">
        <div class="m-from"><span>${esc(m.from === me ? (m.to === '*' ? 'You · public' : 'To ' + m.to) : m.from)}</span><span class="m-time">${fmtTime(m.ts)}</span></div>
        <div class="m-subj">${esc(m.subject)}</div>
      </li>`).join('') : `<li class="empty">${this.tab === 'sent' ? 'You haven’t sent anything yet.' : 'Nothing here yet.'}</li>`;
    ul.onclick = (e) => { const li = e.target.closest('li[data-id]'); if (li) this.#select(li.dataset.id); };
  }
  #emptyView() { $('#msg-view').innerHTML = `<div class="empty">Select a message, or start a new one.</div>`; }
  #select(id) {
    const m = [...store.inbox(), ...store.publicBoard(), ...store.sent()].find((x) => x.id === id); if (!m) return;
    this.selected = id; if (m.to === store.me) store.markRead(id);
    this.#renderList();
    const me = store.me, thread = store.thread(m);
    const replyTo = m.from === me ? m.to : m.from; const isPublic = m.to === '*';
    $('#msg-view').innerHTML = `
      <h2>${esc(thread[0].subject)}</h2>
      <div class="msg-meta">${isPublic ? 'Public channel' : 'Direct message'} · ${thread.length} message${thread.length > 1 ? 's' : ''}</div>
      <div class="thread">${thread.map((x) => `<div class="bubble ${x.from === me ? 'mine' : ''}"><div class="m-from"><span>${esc(x.from === me ? 'You' : x.from)}</span><span class="m-time">${fmtTime(x.ts)}</span></div><div class="msg-text">${esc(x.body)}</div></div>`).join('')}</div>
      <form class="compose" id="reply-form">
        <textarea id="reply-body" placeholder="${isPublic ? 'Reply on the public channel…' : 'Reply to ' + esc(replyTo) + '…'}" required maxlength="2000"></textarea>
        <div class="actions"><button class="btn primary" type="submit">Send reply</button></div>
      </form>`;
    $('#reply-form').onsubmit = (e) => {
      e.preventDefault(); const body = $('#reply-body').value.trim(); if (!body) return;
      const root = thread[0];
      store.send({ to: isPublic ? '*' : replyTo, subject: root.subject.startsWith('Re:') ? root.subject : 'Re: ' + root.subject, body, replyTo: root.id });
      this.#select(id);
    };
  }
  #compose() {
    $('#msg-view').innerHTML = `
      <h2>New message</h2>
      <form class="compose" id="compose-form">
        <div class="row">
          <label class="field small"><span>Send to</span>
            <select id="c-mode"><option value="public">Public channel</option><option value="direct">A callsign</option></select></label>
          <label class="field" id="c-to-wrap" hidden><span>Callsign</span><input id="c-to" maxlength="20" placeholder="e.g. Vega" /></label>
        </div>
        <label class="field"><span>Subject</span><input id="c-subj" maxlength="80" placeholder="What’s it about?" /></label>
        <label class="field"><span>Message</span><textarea id="c-body" required maxlength="2000" placeholder="Type your message…"></textarea></label>
        <div class="actions"><button class="btn primary" type="submit">Send</button></div>
      </form>`;
    const mode = $('#c-mode'); mode.onchange = () => { $('#c-to-wrap').hidden = mode.value !== 'direct'; };
    $('#compose-form').onsubmit = (e) => {
      e.preventDefault(); const body = $('#c-body').value.trim(); if (!body) return;
      const to = mode.value === 'direct' ? $('#c-to').value.trim() : '*'; if (!to) { $('#c-to').focus(); return; }
      const m = store.send({ to, subject: $('#c-subj').value.trim(), body });
      this.#termTab(to === '*' ? 'public' : 'sent'); this.#select(m.id);
    };
    setTimeout(() => $('#c-body')?.focus(), 50);
  }

  /* ----- news ----- */
  #newsCat(cat) {
    $('#news-title').textContent = CATS[cat];
    const badge = document.querySelector('#newsreader .sample-badge'); badge.textContent = feedLabel(); badge.classList.toggle('live', FEED.live);
    document.querySelectorAll('#news-tabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.cat === cat));
    const ticks = cat === 'markets' ? `<div class="tickers">${NEWS.tickers.map((t) => `<div class="tick"><b>${esc(t.sym)}</b><div class="v">${t.v.toLocaleString()}</div><div class="${t.ch >= 0 ? 'up' : 'down'}">${t.ch >= 0 ? '▲' : '▼'} ${Math.abs(t.ch).toFixed(2)}%</div></div>`).join('')}</div>` : '';
    const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : null);
    $('#news-body').innerHTML = ticks + NEWS[cat].map((s) => {
      const url = safeUrl(s.link);
      const src = FEED.live ? esc(s.source || 'Source') : 'SAMPLE';
      return `<article class="story"><div class="s-kicker">${esc(CATS[cat].toUpperCase())} · ${src}</div><h3>${esc(s.title.replace(/^Sample:\s*/, ''))}</h3><p>${esc(s.summary || '')}</p>${url ? `<a class="s-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Read the full story at ${esc(s.source || 'the source')} ↗</a>` : ''}</article>`;
    }).join('');
  }

  /* ----- HUD bits ----- */
  prompt(text, locked) { const p = $('#prompt'); if (!text) { p.hidden = true; return; } p.hidden = false; p.classList.toggle('locked', !!locked); $('#prompt-text').textContent = text; }
  toast(text) { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(this._tt); this._tt = setTimeout(() => (t.hidden = true), 2800); }
  location(name) { const l = $('#loc-name'); if (l.textContent !== name) l.textContent = name; }
}
