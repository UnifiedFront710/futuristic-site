// SAMPLE news content. Placeholder stories so the Newsroom has something to show.
// These are not real news. A daily job will replace this with live headlines.
export const NEWS = {
  world: [
    { title: 'Sample: Global leaders gather for climate talks', summary: 'Placeholder story. Live world headlines will appear here once the daily feed is connected.' },
    { title: 'Sample: New deep-sea survey maps uncharted ridge', summary: 'Placeholder story showing how science items will look on the World wall.' },
    { title: 'Sample: Trade ministers outline shipping corridor plan', summary: 'Placeholder story. Each card will link to its original source.' },
    { title: 'Sample: Record turnout reported in regional elections', summary: 'Placeholder story for layout testing.' },
    { title: 'Sample: Orbital telescope returns first images', summary: 'Placeholder story for layout testing.' },
  ],
  usa: [
    { title: 'Sample: Congress debates infrastructure package', summary: 'Placeholder story. Live U.S. headlines will appear here once the daily feed is connected.' },
    { title: 'Sample: Winter storm expected across the Midwest', summary: 'Placeholder story showing how weather items will look.' },
    { title: 'Sample: City transit systems test autonomous shuttles', summary: 'Placeholder story for layout testing.' },
    { title: 'Sample: New national park visitor center opens', summary: 'Placeholder story for layout testing.' },
    { title: 'Sample: Tech hiring trends shift toward AI roles', summary: 'Placeholder story for layout testing.' },
  ],
  markets: [
    { title: 'Sample: Stocks drift as investors await jobs data', summary: 'Placeholder story. Market news and delayed quotes will appear here once the daily feed is connected.' },
    { title: 'Sample: Chipmakers lead sector gains', summary: 'Placeholder story for layout testing.' },
    { title: 'Sample: Oil steadies after volatile week', summary: 'Placeholder story for layout testing.' },
    { title: 'Sample: Treasury yields edge lower', summary: 'Placeholder story for layout testing.' },
  ],
  // Illustrative numbers only.
  tickers: [
    { sym: 'IDX-A', name: 'Sample index A', v: 5120.4, ch: +0.62 },
    { sym: 'IDX-B', name: 'Sample index B', v: 38210.9, ch: -0.18 },
    { sym: 'IDX-C', name: 'Sample index C', v: 16044.2, ch: +1.05 },
    { sym: 'OIL', name: 'Sample crude', v: 78.31, ch: -0.44 },
    { sym: 'GOLD', name: 'Sample gold', v: 2333.1, ch: +0.21 },
    { sym: 'BTC', name: 'Sample crypto', v: 67012, ch: +2.31 },
  ],
};
export const CATS = { world: 'World', usa: 'USA', markets: 'Markets' };

/** Live headlines: written daily by .github/workflows/news.yml into data/news.json. */
export const FEED = { live: false, updated: null };
export async function loadLiveNews() {
  try {
    const r = await fetch('data/news.json', { cache: 'no-cache' }); if (!r.ok) return false;
    const d = await r.json();
    if (!d?.live || !(d.world?.length || d.usa?.length || d.markets?.length)) return false;
    for (const k of ['world', 'usa', 'markets']) if (d[k]?.length) NEWS[k] = d[k];
    if (d.tickers?.length) NEWS.tickers = d.tickers;
    FEED.live = true; FEED.updated = d.updated; return true;
  } catch { return false; }
}
export function feedLabel() {
  if (!FEED.live) return 'SAMPLE FEED · live news coming soon';
  const dt = new Date(FEED.updated);
  return `LIVE · updated ${dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${dt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}
