// Collects today's headlines from public RSS feeds and delayed market quotes, and writes
// data/news.json for the Prism Newsroom. Runs daily in GitHub Actions (see .github/workflows/news.yml).
// No dependencies: Node 18+ (built-in fetch). Usage: node scripts/fetch-news.mjs [outFile]
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const FEEDS = {
  world: [
    ['BBC News', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
    ['NPR', 'https://feeds.npr.org/1004/rss.xml'],
  ],
  usa: [
    ['NPR', 'https://feeds.npr.org/1003/rss.xml'],
    ['BBC News', 'https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml'],
  ],
  markets: [
    ['CNBC', 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258'],
    ['NPR', 'https://feeds.npr.org/1017/rss.xml'],
  ],
};
// Stooq: free delayed quotes, no key. [symbol, display name, label]
const QUOTES = [['^spx', 'S&P 500', 'SPX'], ['^dji', 'Dow Jones', 'DJI'], ['^ndq', 'Nasdaq 100', 'NDX'], ['cl.f', 'Crude oil', 'OIL'], ['gc.f', 'Gold', 'GOLD'], ['btcusd', 'Bitcoin', 'BTC']];
const PER_CATEGORY = 8;
const UA = 'Mozilla/5.0 (compatible; NexusNewsroom/1.0; daily headline digest)';

const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? decode(m[1]) : ''; };

export function parseRSS(xml, source) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([it]) => {
    const summary = tag(it, 'description');
    return { title: tag(it, 'title'), summary: summary.length > 240 ? summary.slice(0, 237).replace(/\s+\S*$/, '') + '…' : summary,
      link: tag(it, 'link'), source, published: Date.parse(tag(it, 'pubDate')) || null };
  }).filter((s) => s.title && /^https?:\/\//.test(s.link));
}

export function parseStooq(csv) {
  const [head, ...rows] = csv.trim().split(/\r?\n/); const cols = head.toLowerCase().split(',');
  return rows.map((r) => Object.fromEntries(r.split(',').map((v, i) => [cols[i], v])));
}

async function get(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
}

async function main(out) {
  const result = { updated: new Date().toISOString(), live: true };
  for (const [cat, feeds] of Object.entries(FEEDS)) {
    const all = [];
    for (const [source, url] of feeds) {
      try { all.push(...parseRSS(await get(url), source)); } catch (e) { console.warn('feed failed:', source, e.message); }
    }
    const seen = new Set();
    result[cat] = all.sort((a, b) => (b.published ?? 0) - (a.published ?? 0))
      .filter((s) => { const k = s.title.toLowerCase().slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, PER_CATEGORY);
  }
  // quotes: today's close vs open as the change (Stooq light CSV gives OHLC for the latest session)
  try {
    const rows = parseStooq(await get(`https://stooq.com/q/l/?s=${QUOTES.map((q) => q[0]).join(',')}&f=sd2t2ohlcv&h&e=csv`));
    result.tickers = QUOTES.map(([sym, name, label]) => {
      const r = rows.find((x) => x.symbol?.toLowerCase() === sym); const o = parseFloat(r?.open), c = parseFloat(r?.close);
      return Number.isFinite(c) && Number.isFinite(o) && o ? { sym: label, name, v: +c.toFixed(2), ch: +(((c - o) / o) * 100).toFixed(2), date: r.date } : null;
    }).filter(Boolean);
  } catch (e) { console.warn('quotes failed:', e.message); result.tickers = []; }

  const total = result.world.length + result.usa.length + result.markets.length;
  if (total < 3) { console.error('Too few stories fetched; keeping the previous file.'); process.exit(1); }
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(result, null, 2) + '\n');
  console.log(`wrote ${out}: world ${result.world.length}, usa ${result.usa.length}, markets ${result.markets.length}, tickers ${result.tickers.length}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2] || 'data/news.json');
