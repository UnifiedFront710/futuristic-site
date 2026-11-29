// Draws the in-world screen contents (canvas textures) for the rooms.
const F = { d: 'Orbitron, sans-serif', b: 'Rajdhani, sans-serif' };
export const fmtTime = (ts) => {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'now'; if (m < 60) return `${m}m ago`; if (m < 1440) return `${Math.round(m / 60)}h ago`; return `${Math.round(m / 1440)}d ago`;
};

function frame(c, w, h, title, kicker, accent) {
  c.clearRect(0, 0, w, h);
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(10,30,60,0.55)'); g.addColorStop(1, 'rgba(4,8,24,0.35)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = accent; c.lineWidth = 4; c.globalAlpha = 0.85;
  const k = 40; // corner brackets
  for (const [x, y, sx, sy] of [[8, 8, 1, 1], [w - 8, 8, -1, 1], [8, h - 8, 1, -1], [w - 8, h - 8, -1, -1]]) { c.beginPath(); c.moveTo(x + sx * k, y); c.lineTo(x, y); c.lineTo(x, y + sy * k); c.stroke(); }
  c.globalAlpha = 0.25; c.lineWidth = 1; for (let y = 0; y < h; y += 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  c.globalAlpha = 1;
  c.fillStyle = accent; c.font = `700 ${h * 0.035}px ${F.d}`; c.textBaseline = 'top'; c.fillText(kicker.split('').join(' '), 48, 40);
  c.fillStyle = '#ffffff'; c.font = `900 ${h * 0.075}px ${F.d}`; c.fillText(title, 48, 40 + h * 0.05);
  c.fillStyle = accent; c.fillRect(48, 40 + h * 0.14, w - 96, 3);
  return 40 + h * 0.17;
}

function wrap(c, text, x, y, maxW, lh, maxLines) {
  const words = text.split(/\s+/); let line = '', n = 0;
  for (const wd of words) {
    const t = line ? line + ' ' + wd : wd;
    if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = wd; if (++n >= maxLines - 1) { line += '…'; break; } } else line = t;
  }
  c.fillText(line, x, y); return y + lh;
}

export function drawMessages(lc, { title, kicker, accent, items, me, empty }) {
  const { canvas: cv, ctx: c } = lc; const w = cv.width, h = cv.height;
  let y = frame(c, w, h, title, kicker, accent);
  if (!items.length) { c.fillStyle = '#8ea6c4'; c.font = `500 ${h * 0.045}px ${F.b}`; c.fillText(empty, 48, y + 20); }
  const rowH = h * 0.135;
  for (const m of items.slice(0, Math.floor((h - y - 40) / rowH))) {
    c.fillStyle = m.read ? 'rgba(255,255,255,0.04)' : 'rgba(255,79,216,0.12)'; c.fillRect(48, y, w - 96, rowH - 14);
    if (!m.read) { c.fillStyle = '#ff4fd8'; c.fillRect(48, y, 6, rowH - 14); }
    c.fillStyle = '#ffffff'; c.font = `700 ${h * 0.042}px ${F.b}`; c.fillText(m.from === me ? `You → ${m.to === '*' ? 'Public' : m.to}` : m.from, 72, y + 12);
    c.fillStyle = '#8ea6c4'; c.font = `500 ${h * 0.034}px ${F.b}`; c.textAlign = 'right'; c.fillText(fmtTime(m.ts), w - 70, y + 14); c.textAlign = 'left';
    c.fillStyle = '#cfe8ff'; c.font = `500 ${h * 0.038}px ${F.b}`;
    let s = m.subject; while (c.measureText(s).width > w - 170 && s.length > 4) s = s.slice(0, -2); if (s !== m.subject) s += '…';
    c.fillText(s, 72, y + 12 + h * 0.05);
    y += rowH;
  }
  lc.texture.needsUpdate = true;
}

export function drawStatus(lc, { me, unread, accent }) {
  const { canvas: cv, ctx: c } = lc; const w = cv.width, h = cv.height;
  let y = frame(c, w, h, 'STATUS', 'OPERATOR', accent);
  c.fillStyle = '#fff'; c.font = `700 ${h * 0.07}px ${F.d}`; c.fillText(me, 48, y + 10);
  c.fillStyle = '#8ea6c4'; c.font = `500 ${h * 0.04}px ${F.b}`; c.fillText('Callsign', 48, y + 10 + h * 0.085);
  c.fillStyle = unread ? '#ff4fd8' : '#4dffa6'; c.font = `900 ${h * 0.16}px ${F.d}`; c.fillText(String(unread), 48, y + h * 0.18);
  c.fillStyle = '#8ea6c4'; c.font = `500 ${h * 0.04}px ${F.b}`; c.fillText(unread === 1 ? 'Unread message' : 'Unread messages', 48, y + h * 0.36);
  c.fillStyle = accent; c.font = `600 ${h * 0.036}px ${F.b}`; c.fillText('Walk to the console and press E', 48, h - 90);
  lc.texture.needsUpdate = true;
}

export function drawNews(lc, { title, kicker, accent, items, live = false }) {
  const { canvas: cv, ctx: c } = lc; const w = cv.width, h = cv.height;
  let y = frame(c, w, h, title, kicker, accent);
  c.fillStyle = '#ffcf6a'; c.font = `700 ${h * 0.028}px ${F.d}`; c.textAlign = 'right'; c.fillStyle = live ? '#4dffa6' : '#ffcf6a'; c.fillText(live ? 'LIVE' : 'SAMPLE FEED', w - 48, 46); c.textAlign = 'left';
  const [lead, ...rest] = items;
  if (lead) {
    c.fillStyle = '#fff'; c.font = `700 ${h * 0.062}px ${F.b}`; y = wrap(c, lead.title.replace(/^Sample:\s*/, ''), 48, y + 6, w - 96, h * 0.07, 2);
    c.fillStyle = '#9fb7d6'; c.font = `500 ${h * 0.04}px ${F.b}`; y = wrap(c, lead.summary, 48, y + 4, w - 96, h * 0.05, 2) + 14;
  }
  c.fillStyle = accent; c.fillRect(48, y, w - 96, 2); y += 22;
  c.font = `600 ${h * 0.042}px ${F.b}`;
  for (const it of rest) { if (y > h - 80) break; c.fillStyle = accent; c.fillRect(48, y + h * 0.018, 10, 10); c.fillStyle = '#e8f6ff'; y = wrap(c, it.title.replace(/^Sample:\s*/, ''), 72, y, w - 130, h * 0.05, 1) + 10; }
  lc.texture.needsUpdate = true;
}

export function drawMarkets(lc, { tickers, accent, t = 0, live = false }) {
  const { canvas: cv, ctx: c } = lc; const w = cv.width, h = cv.height;
  let y = frame(c, w, h, 'MARKETS', 'PRISM · FINANCE', accent);
  c.fillStyle = '#ffcf6a'; c.font = `700 ${h * 0.028}px ${F.d}`; c.textAlign = 'right'; c.fillStyle = live ? '#4dffa6' : '#ffcf6a'; c.fillText(live ? 'DELAYED QUOTES' : 'SAMPLE DATA', w - 48, 46); c.textAlign = 'left';
  // chart
  const cx = 48, cw = w * 0.58, ch = h - y - 70, cy = y + 10;
  c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1;
  for (let i = 0; i <= 5; i++) { c.beginPath(); c.moveTo(cx, cy + ch * i / 5); c.lineTo(cx + cw, cy + ch * i / 5); c.stroke(); }
  const N = 48; let v = 50; const pts = [];
  for (let i = 0; i < N; i++) { v += Math.sin(i * 0.7 + 1.3) * 3 + Math.sin(i * 0.23) * 2 + (i > 30 ? 0.8 : 0); pts.push(v); }
  const mn = Math.min(...pts) - 4, mx = Math.max(...pts) + 4, bw = cw / N;
  pts.forEach((p, i) => { // candles
    const o = i ? pts[i - 1] : p, up = p >= o, hi = Math.max(o, p) + 2 + (i % 3), lo = Math.min(o, p) - 2 - (i % 2);
    const Y = (q) => cy + ch - (q - mn) / (mx - mn) * ch;
    c.strokeStyle = c.fillStyle = up ? '#4dffa6' : '#ff5c7a';
    c.beginPath(); c.moveTo(cx + i * bw + bw / 2, Y(hi)); c.lineTo(cx + i * bw + bw / 2, Y(lo)); c.stroke();
    c.fillRect(cx + i * bw + 2, Math.min(Y(o), Y(p)), bw - 4, Math.max(2, Math.abs(Y(o) - Y(p))));
  });
  // ticker list
  let ty = y + 10; const tx = cx + cw + 40;
  for (const tk of tickers) {
    const up = tk.ch >= 0;
    c.fillStyle = 'rgba(255,255,255,0.04)'; c.fillRect(tx, ty, w - tx - 48, h * 0.1);
    c.fillStyle = '#fff'; c.font = `700 ${h * 0.04}px ${F.d}`; c.fillText(tk.sym, tx + 16, ty + 12);
    c.fillStyle = up ? '#4dffa6' : '#ff5c7a'; c.font = `700 ${h * 0.045}px ${F.b}`; c.textAlign = 'right';
    c.fillText(`${up ? '▲' : '▼'} ${Math.abs(tk.ch).toFixed(2)}%`, w - 64, ty + 10);
    c.fillStyle = '#cfe8ff'; c.font = `500 ${h * 0.034}px ${F.b}`; c.fillText(tk.v.toLocaleString(), w - 64, ty + 10 + h * 0.05); c.textAlign = 'left';
    ty += h * 0.115; if (ty > h - 80) break;
  }
  lc.texture.needsUpdate = true;
}

export function drawTicker(lc, { tickers, headlines }) {
  const { canvas: cv, ctx: c } = lc; const w = cv.width, h = cv.height;
  c.fillStyle = 'rgba(4,8,20,0.9)'; c.fillRect(0, 0, w, h);
  c.textBaseline = 'middle'; let x = 20;
  const items = [...tickers.map((t) => ({ t: `${t.sym} ${t.v.toLocaleString()} ${t.ch >= 0 ? '▲' : '▼'}${Math.abs(t.ch).toFixed(2)}%`, c: t.ch >= 0 ? '#4dffa6' : '#ff5c7a' })),
    ...headlines.map((s) => ({ t: s.replace(/^Sample:\s*/, ''), c: '#e8f6ff' }))];
  c.font = `700 ${h * 0.5}px Rajdhani, sans-serif`;
  while (x < w) for (const it of items) { if (x > w) break; c.fillStyle = it.c; c.fillText(it.t, x, h / 2); x += c.measureText(it.t).width + 30; c.fillStyle = '#ff4fd8'; c.fillText('◆', x, h / 2); x += 50; }
  lc.texture.needsUpdate = true;
}
