// Рушій сканера: дані бірж, індикатори, агенти, радар, бот і навчання.
// Один і той самий код працює в браузері (docs/index.html) і на сервері (bot/run.mjs через GitHub Actions).
const BN = 'https://fapi.binance.com', BY = 'https://api.bybit.com', HL = 'https://api.hyperliquid.xyz/info';
let STORE = globalThis.ENGINE_STORE || (typeof localStorage !== 'undefined' ? localStorage : null);
const load = (k, d) => { try { return JSON.parse(STORE.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { STORE.setItem(k, JSON.stringify(v)); } catch {} };

// ---------- мережа
const getJ = async (url, ms = 12000) => { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(r.status); return r.json(); };
const postJ = async (body) => { const r = await fetch(HL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
const q = (u, p) => u + '?' + new URLSearchParams(p);
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const j = i++; try { out[j] = await fn(items[j]); } catch { out[j] = null; } } })); return out; }

const CACHE = {};
async function cached(k, ttl, fn) { if (CACHE[k] && Date.now() - CACHE[k].t < ttl) return CACHE[k].v; const v = await fn(); CACHE[k] = { t: Date.now(), v }; return v; }
// кеш свічок: перший раз 300 барів, далі лише 3 останні (швидше і легше для API)
const KL = new Map();
async function klines(key, fetcher) {
  const have = KL.get(key);
  let fresh = await fetcher(have?.length ? 3 : 300).catch(() => []);
  if (have?.length && fresh.length && have.at(-1)[5] < fresh[0][5] - 3600e3) fresh = await fetcher(300).catch(() => fresh);
  if (!fresh.length) return have || [];
  const merged = have?.length ? have.filter(k => k[5] < fresh[0][5]).concat(fresh).slice(-300) : fresh;
  KL.set(key, merged); return merged;
}

async function fetchBinance(top) {
  const [tk, prem] = await Promise.all([getJ(BN + '/fapi/v1/ticker/24hr'), getJ(BN + '/fapi/v1/premiumIndex')]);
  const fund = Object.fromEntries(prem.map(p => [p.symbol, +p.lastFundingRate]));
  let byf = {}, byOk = 'ok';
  try { const b = await getJ(q(BY + '/v5/market/tickers', { category: 'linear' })); b.result.list.forEach(t => { if (t.fundingRate) byf[t.symbol] = +t.fundingRate; }); } catch (e) { byOk = 'недоступно'; }
  const rows = tk.filter(t => t.symbol.endsWith('USDT') && +t.quoteVolume > 2e7).sort((a, b) => b.quoteVolume - a.quoteVolume).slice(0, top);
  const snaps = await pool(rows, 6, async t => {
    const s = t.symbol;
    const [kl, oi, ls] = await Promise.all([
      klines('bn:' + s, n => getJ(q(BN + '/fapi/v1/klines', { symbol: s, interval: '1h', limit: n })).then(a => a.map(k => [+k[1], +k[2], +k[3], +k[4], +k[5], k[0]]))),
      getJ(q(BN + '/futures/data/openInterestHist', { symbol: s, period: '1h', limit: 25 })).catch(() => []),
      getJ(q(BN + '/futures/data/globalLongShortAccountRatio', { symbol: s, period: '1h', limit: 1 })).catch(() => []),
    ]);
    return { symbol: s, price: +t.lastPrice, chg: +t.priceChangePercent, vol: +t.quoteVolume, funding: fund[s] ?? null, fundingBy: byf[s] ?? null,
      kl, oi: oi.map(o => +o.sumOpenInterestValue), ls: ls.length ? +ls[ls.length - 1].longShortRatio : null };
  });
  const all = Object.fromEntries(tk.filter(t => t.symbol.endsWith('USDT')).map(t => [t.symbol.slice(0, -4), { price: +t.lastPrice, chg: +t.priceChangePercent }]));
  let fresh = [];
  try {
    const info = await cached('bn-info', 3600e3, () => getJ(BN + '/fapi/v1/exchangeInfo', 20000).then(x => x.symbols.map(y => [y.baseAsset, y.onboardDate, y.status, y.contractType])));
    fresh = info.filter(([, d, st, ct]) => st === 'TRADING' && ct === 'PERPETUAL' && Date.now() - d < 14 * 864e5).map(([b, d]) => ({ base: b, t: d }));
  } catch {}
  return { source: 'Binance USDT-M' + (byOk === 'ok' ? ' + Bybit' : ''), snaps: snaps.filter(Boolean), all, fresh };
}

async function fetchHL(top) {
  const [meta, ctx] = await postJ({ type: 'metaAndAssetCtxs' });
  const rows = meta.universe.map((a, i) => ({ a, c: ctx[i] })).filter(r => !r.a.isDelisted && r.c.markPx && +r.c.dayNtlVlm > 5e6)
    .sort((x, y) => y.c.dayNtlVlm - x.c.dayNtlVlm).slice(0, top);
  const now = Date.now();
  let hist = load('fs-hl-oi', {});
  const snaps = await pool(rows, 4, async ({ a, c }) => {
    const kl = await klines('hl:' + a.name, n => postJ({ type: 'candleSnapshot', req: { coin: a.name, interval: '1h', startTime: now - n * 3600e3, endTime: now } }).then(a => a.map(k => [+k.o, +k.h, +k.l, +k.c, +k.v, k.t])));
    const px = +c.markPx, prev = +c.prevDayPx || px, oiUsd = +c.openInterest * px;
    const h = (hist[a.name] || []).filter(([t]) => now - t < 25 * 3600e3);
    if (!h.length || now - h[h.length - 1][0] > 10 * 60e3) h.push([now, oiUsd]);
    hist[a.name] = h;
    const old = h.filter(([t]) => now - t >= 3600e3);
    return { symbol: a.name + '-PERP', price: px, chg: (px / prev - 1) * 100, vol: +c.dayNtlVlm, funding: +c.funding * 8, fundingBy: null,
      kl, oi: old.length ? [old[0][1], oiUsd] : [], ls: null };
  });
  store('fs-hl-oi', hist);
  const all = Object.fromEntries(meta.universe.map((a, i) => [a.name, { price: +ctx[i].markPx, chg: (+ctx[i].markPx / (+ctx[i].prevDayPx || +ctx[i].markPx) - 1) * 100 }]));
  // нові монети Hyperliquid: запамʼятовуємо, коли вперше побачили кожну
  const seen = load("fs-hl-seen", null), firstRun = !seen, S = seen || {};
  meta.universe.forEach(a => { if (!a.isDelisted && !S[a.name]) S[a.name] = firstRun ? 0 : now; });
  store('fs-hl-seen', S);
  const fresh = Object.entries(S).filter(([, t]) => t && now - t < 14 * 864e5).map(([b, t]) => ({ base: b, t }));
  return { source: 'Hyperliquid perps', snaps: snaps.filter(Boolean), all, fresh };
}

// ---------- індикатори
const ema = (v, n) => { const k = 2 / (n + 1), o = [v[0]]; for (let i = 1; i < v.length; i++) o.push(v[i] * k + o[i - 1] * (1 - k)); return o; };
function rsi(c, n = 14) { if (c.length <= n) return null; let g = 0, l = 0; for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; g += Math.max(d, 0); l += Math.max(-d, 0); } g /= n; l /= n;
  for (let i = n + 1; i < c.length; i++) { const d = c[i] - c[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; } return l === 0 ? (g > 0 ? 100 : 50) : 100 - 100 / (1 + g / l); }
function atr(kl, n = 14) { const t = []; for (let i = 1; i < kl.length; i++) t.push(Math.max(kl[i][1] - kl[i][2], Math.abs(kl[i][1] - kl[i - 1][3]), Math.abs(kl[i][2] - kl[i - 1][3]))); if (!t.length) return 0; if (t.length < n) return t.reduce((a, b) => a + b) / t.length;
  let a = t.slice(0, n).reduce((x, y) => x + y) / n; for (const x of t.slice(n)) a = (a * (n - 1) + x) / n; return a; }
const pct = (a, b) => a ? (b - a) / a * 100 : 0;
const cl = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

// ---------- агенти
const AGENTS = {
  'Моментум': { w: .35, run(s) {
    if (s.kl.length < 60) return null;
    const h = s.kl.map(k => k[1]), l = s.kl.map(k => k[2]), c = s.kl.map(k => k[3]), v = s.kl.map(k => k[4]), L = c.length - 1;
    const e20 = ema(c, 20)[L], e50 = ema(c, 50)[L], r = rsi(c);
    const hi = Math.max(...h.slice(-25, -1)), lo = Math.min(...l.slice(-25, -1)), vx = v[L] / (v.slice(-25, -1).reduce((a, b) => a + b) / 24 || 1);
    const trend = e20 > e50 && c[L] > e20 ? 1 : e20 < e50 && c[L] < e20 ? -1 : 0, br = c[L] > hi ? 1 : c[L] < lo ? -1 : 0, d = br || trend;
    if (!d) return null;
    let sc = .35 * (trend === d) + .35 * (br === d) + .2 * cl((vx - 1) / 2);
    const why = [`EMA20 ${e20 > e50 ? '>' : '<'} EMA50`, `RSI ${r.toFixed(0)}`];
    if (br) why.push('пробій 24г ' + (br > 0 ? 'максимуму' : 'мінімуму'));
    if (vx > 1.5) why.push(`обсяг ×${vx.toFixed(1)}`);
    if ((d > 0 && r > 75) || (d < 0 && r < 25)) { sc *= .5; why.push('ризик розвороту (RSI екстремум)'); } else sc += .1;
    return { d, sc: cl(sc), why: why.join(', ') };
  } },
  'Відкритий інтерес': { w: .25, run(s) {
    if (s.oi.length < 2 || s.kl.length < 25) return null;
    const oc = pct(s.oi[0], s.oi[s.oi.length - 1]), pc = pct(s.kl[s.kl.length - 25][3], s.kl[s.kl.length - 1][3]);
    if (Math.abs(oc) < 3 || Math.abs(pc) < 1) return null;
    const st = cl(Math.abs(oc) / 20) * .6 + cl(Math.abs(pc) / 10) * .4, f = x => (x > 0 ? '+' : '') + x.toFixed(1) + '%';
    if (oc > 0 && pc > 0) return { d: 1, sc: st, why: `OI ${f(oc)}, ціна ${f(pc)}: нові лонги підтверджують ріст` };
    if (oc > 0) return { d: -1, sc: st, why: `OI ${f(oc)}, ціна ${f(pc)}: набираються шорти` };
    if (pc > 0) return { d: 1, sc: st * .4, why: `OI ${f(oc)}, ціна ${f(pc)}: шорти закриваються (слабкий сигнал)` };
    return { d: -1, sc: st * .4, why: `OI ${f(oc)}, ціна ${f(pc)}: лонги виходять (слабкий сигнал)` };
  } },
  'Фінансування': { w: .25, run(s) {
    const f = s.funding; if (f == null || Math.abs(f) < .0005) return null;
    return f > 0 ? { d: -1, sc: cl(f / .002), why: `фандинг ${(f * 100).toFixed(3)}%/8г: натовп у лонгах, переплачує` }
                 : { d: 1, sc: cl(-f / .002), why: `фандинг ${(f * 100).toFixed(3)}%/8г: шорти платять, можливий сквіз` };
  } },
  'Сентимент': { w: .15, run(s) {
    const r = s.ls; if (r == null) return null;
    if (r > 2.5) return { d: -1, sc: cl((r - 2.5) / 2 + .3), why: `L/S ${r.toFixed(2)}: роздріб масово в лонгах` };
    if (r < .8) return { d: 1, sc: cl((.8 - r) / .5 + .3), why: `L/S ${r.toFixed(2)}: роздріб масово в шортах` };
    return null;
  } },
};

const SNAP = new Map();
const base = sym => sym.replace(/USDT$|-PERP$/, '');

// Перевірка на історії: як відпрацьовували сигнали агента «Моментум» у тому ж напрямку
// на цій монеті (1г свічки, до 300 барів). Стоп 1.5·ATR, ціль 3·ATR (2R), макс. 48 год.
// Якщо в одній свічці зачеплено і стоп, і ціль — рахуємо як стоп (песимістично).
function backtest(kl, dir) {
  let i = 60, n = 0, win = 0, loss = 0, R = 0;
  while (i < kl.length - 1) {
    const sig = AGENTS['Моментум'].run({ kl: kl.slice(0, i + 1) });
    if (!sig || sig.d !== dir) { i++; continue; }
    const A = atr(kl.slice(0, i + 1)), e = kl[i][3], st = e - dir * 1.5 * A, tp = e + dir * 3 * A;
    let j = i + 1, res = null;
    for (; j < Math.min(kl.length, i + 49); j++) {
      const [, h, l] = kl[j];
      if (dir > 0 ? l <= st : h >= st) { res = -1; break; }
      if (dir > 0 ? h >= tp : l <= tp) { res = 2; break; }
    }
    if (res === null) { if (j >= kl.length) break; res = (kl[j - 1][3] - e) * dir / (1.5 * A); }
    n++; R += res; if (res > 0) win++; else loss++;
    i = j + 1;
  }
  return { n, win, loss, R, days: Math.round(kl.length / 24) };
}

function analyze(data, c) {
  const hits = Object.fromEntries(Object.keys(AGENTS).map(k => [k, 0]));
  const setups = [], arbs = [], market = [];
  for (const s of data.snaps) {
    const sig = [];
    for (const [name, a] of Object.entries(AGENTS)) { const r = a.run(s); if (r) { sig.push({ ...r, agent: name, w: a.w }); hits[name]++; } }
    const closes = s.kl.map(k => k[3]);
    SNAP.set(s.symbol, s);
    const vols = s.kl.map(k => k[4]), vx = vols.length > 25 ? vols.at(-1) / (vols.slice(-25, -1).reduce((a, b) => a + b) / 24 || 1) : null;
    market.push({ symbol: s.symbol, base: base(s.symbol), vx, price: s.price, chg: s.chg, vol: s.vol, funding: s.funding, oi: s.oi.length > 1 ? pct(s.oi[0], s.oi[s.oi.length - 1]) : null,
      rsi: rsi(closes), ls: s.ls, trend: closes.length > 50 ? Math.sign(ema(closes, 20).at(-1) - ema(closes, 50).at(-1)) : 0 });
    if (s.funding != null && s.fundingBy != null && Math.abs(s.funding - s.fundingBy) >= .0003) {
      const sp = s.funding - s.fundingBy;
      arbs.push({ symbol: s.symbol, bn: s.funding, by: s.fundingBy, sp, apr: Math.abs(sp) * 3 * 365 * 100, plan: sp > 0 ? 'ЛОНГ Bybit · ШОРТ Binance' : 'ЛОНГ Binance · ШОРТ Bybit' });
    }
    const net = sig.reduce((a, g) => a + g.w * g.d * g.sc, 0), d = net > 0 ? 1 : -1;
    const agree = sig.filter(g => g.d === d), against = sig.filter(g => g.d === -d);
    if (agree.length < 2 || Math.abs(net) < .2 || !s.kl.length) continue;
    const A = atr(s.kl) || s.price * .01, e = closes.at(-1), stop = e - d * 1.5 * A, riskUsd = c.bal * c.risk / 100, qty = riskUsd / Math.abs(e - stop), notional = qty * e;
    setups.push({ symbol: s.symbol, bt: backtest(s.kl, d), d, conf: Math.min(1, Math.abs(net) / .6), agree, against, vol: s.vol,
      plan: { e, stop, tp1: e + d * 1.5 * A, tp2: e + d * 3 * A, atrp: A / e * 100, riskUsd, notional, lev: Math.max(1, notional / (c.bal * .2)) } });
  }
  setups.sort((a, b) => b.conf - a.conf); arbs.sort((a, b) => Math.abs(b.sp) - Math.abs(a.sp));
  return { hits, setups, arbs, market };
}

const fp = x => x >= 1000 ? x.toLocaleString('uk-UA', { maximumFractionDigits: 1 }) : x >= 1 ? x.toFixed(4) : x.toPrecision(5);
const fm = x => { for (const [u, d] of [['B', 1e9], ['M', 1e6], ['K', 1e3]]) if (Math.abs(x) >= d) return (x / d).toFixed(1) + u; return x.toFixed(0); };

const EXCH = /binance|coinbase|okx|bybit|kraken|upbit|bithumb|kucoin|robinhood|bitget|gate|mexc|hyperliquid|htx|bitfinex/i;
const LIST_RE = /\b(will list|lists|listed|listing|will add|adds|now available|launch(es|ing)?\b.{0,40}\b(perpetual|futures|spot|trading)|new (spot|futures|perpetual|pair))\b/i;
const DELIST_RE = /\b(delist|will remove|removal of|cease trading|termination of .* support)\b/i;
const hrs = t => (Date.now() - t) / 3600e3;
const fmtH = h => h < 1 ? Math.max(1, Math.round(h * 60)) + ' хв тому' : Math.round(h) + ' год тому';

function priceAt(coin, n) {
  if (n.fp) { const k = Object.keys(n.fp).find(k => k.replace(/USDT$|_?USDC?$/, '') === coin); if (k) return +n.fp[k]; }
  const s = [...SNAP.values()].find(x => base(x.symbol) === coin);
  const bar = s && s.kl.find(k => k[5] <= n.t && n.t < k[5] + 3600e3);
  return bar ? bar[0] : null;
}

// стиснута пружина: ширина смуг Боллінджера на мінімумі відносно останніх ~12 днів
function squeeze(kl) {
  if (kl.length < 150) return null;
  const c = kl.map(k => k[3]), bw = [];
  for (let i = 19; i < c.length; i++) { const w = c.slice(i - 19, i + 1), m = w.reduce((a, b) => a + b) / 20; bw.push(4 * Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / 20) / m); }
  const cur = bw.at(-1), hist = bw.slice(0, -48), rank = hist.filter(x => x < cur).length / hist.length, rec = kl.slice(-12);
  const tr = kl.slice(1).map((k, i) => (k[1] - k[2]) / kl[i][3]), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  return { rank, cur, hi: Math.max(...rec.map(k => k[1])), lo: Math.min(...rec.map(k => k[2])), atrR: avg(tr.slice(-24)) / (avg(tr.slice(0, -48)) || 1) };
}

function buildRadar(NEWS, MARKET, LAST) {
  const out = [], all = LAST?.all || {}, mk = b => MARKET.find(x => x.base === b);
  const px = b => mk(b)?.price ?? all[b]?.price;

  // 1) свіжі новини і лістинги: чи вже відреагувала ціна
  const done = new Set();
  for (const n of NEWS) {
    const h = hrs(n.t); if (h > 24 || !n.coins.length) continue;
    const isList = /listing/.test(n.kind) && !/delisting/.test(n.kind) || (EXCH.test(n.author + ' ' + n.venue + ' ' + n.src) && LIST_RE.test(n.text) && !DELIST_RE.test(n.text));
    const isDel = /delisting/.test(n.kind) || (EXCH.test(n.author + ' ' + n.venue + ' ' + n.src) && DELIST_RE.test(n.text));
    if (!isList && !isDel && !(n.hi && h < 12)) continue;
    for (const c of n.coins.slice(0, 2)) {
      if (/^(USDT|USDC|USD|BTC|ETH)$/.test(c) && !isList && !isDel && !n.vip) continue;
      const key = c + (isList ? 'L' : isDel ? 'D' : 'N'); if (done.has(key)) continue; done.add(key);
      const p0 = priceAt(c, n), p1 = px(c), r = p0 && p1 ? (p1 / p0 - 1) * 100 : null;
      const moved = r != null && Math.abs(r) >= (isList ? 15 : 4);
      let score = isList ? 85 : isDel ? 70 : 55 + Math.min(20, n.imp * 2) + (n.vip ? 15 : 0);
      score = score - h * (isList || isDel ? 1.5 : 3) - (moved ? 30 : 0) + (r == null ? -5 : 0);
      out.push({ kind: isList ? 'list' : isDel ? 'delist' : 'news', coin: c, sym: mk(c)?.symbol, score, t: n.t, url: n.url,
        title: `${n.author}${n.handle ? ' @' + n.handle : ''}: ${n.text.slice(0, 160)}`,
        why: (r == null ? (p1 ? 'Ціни на момент новини немає — реакцію не виміряно. ' : 'Монета не торгується на ф\'ючерсах цієї біржі. ') : moved ? `Ціна вже зрушила на ${r > 0 ? '+' : ''}${r.toFixed(1)}% з моменту новини — основний рух, ймовірно, пройшов. ` : `Ціна з моменту новини: ${r > 0 ? '+' : ''}${r.toFixed(1)}% — ринок ще не відіграв. `)
          + (isList ? 'Лістинг на великій біржі часто дає різкий рух у перші години–дні.' : isDel ? 'Делістинг зазвичай тисне на ціну, але буває й відскок після першого проливу.' : n.vip ? 'Пост впливового акаунта.' : 'Новина з високою важливістю.'),
        trigger: isDel ? 'Шорт тільки після відскоку й слабкості; лонг — ні.' : moved ? 'Не наздоганяти. Чекати відкату і повторного тесту.' : `Слідкувати: пробій ${p1 ? fp(p1 * 1.03) : '+3%'} з обсягом = підтвердження.`,
        horizon: 'сьогодні' });
    }
  }

  for (const s of SNAP.values()) {
    const b = base(s.symbol), m = mk(b); if (!m) continue;
    // 2) стиснута пружина
    const q = squeeze(s.kl);
    if (q && q.rank <= .1 && q.atrR < .8) {
      const hint = [m.oi > 3 ? `OI +${m.oi.toFixed(0)}%: гроші заходять` : '', s.funding > .0003 ? 'натовп у лонгах → ризик проливу вниз' : s.funding < -.0002 ? 'натовп у шортах → ризик сквізу вгору' : '', m.trend > 0 ? 'тренд вгору' : m.trend < 0 ? 'тренд вниз' : ''].filter(Boolean).join(', ');
      out.push({ kind: 'squeeze', coin: b, sym: s.symbol, score: 50 + (1 - q.rank / .1) * 20 + (m.oi > 3 ? 10 : 0) + (q.atrR < .5 ? 8 : 0),
        title: `Волатильність стиснута до мінімуму за ${Math.round(s.kl.length / 24)} днів`,
        why: `Ширина діапазону у нижніх ${(q.rank * 100).toFixed(0)}% — після такого затишшя часто йде сильний рух. ${hint ? 'Підказки: ' + hint + '.' : 'Напрям поки невідомий.'}`,
        trigger: `Пробій вище <b>${fp(q.hi)}</b> → лонг · нижче <b>${fp(q.lo)}</b> → шорт`, horizon: '1–3 дні' });
    }
    // 3) натовп перекошений + OI росте = паливо для сквізу
    if (s.funding != null && Math.abs(s.funding) >= .0004 && (m.oi == null || m.oi > 0)) {
      const longs = s.funding > 0;
      out.push({ kind: 'crowd', coin: b, sym: s.symbol, score: 45 + Math.min(30, Math.abs(s.funding) / .002 * 30) + (m.oi > 5 ? 10 : 0) + (s.ls && (longs ? s.ls > 2.5 : s.ls < .8) ? 8 : 0),
        title: `Фандинг ${(s.funding * 100).toFixed(3)}%/8г — натовп масово в ${longs ? 'лонгах' : 'шортах'}`,
        why: `${m.oi != null ? `OI ${m.oi > 0 ? '+' : ''}${m.oi.toFixed(1)}% за добу. ` : ''}Коли всі в одну сторону, ліквідації часто запускають різкий рух ${longs ? 'вниз' : 'вгору'}.`,
        trigger: longs ? `Втрата ${fp(Math.min(...s.kl.slice(-6).map(k => k[2])))} → каскад ліквідацій лонгів` : `Пробій ${fp(Math.max(...s.kl.slice(-6).map(k => k[1])))} → шорт-сквіз`, horizon: 'сьогодні–завтра' });
    }
    // 4) тихе накопичення: обсяг різко виріс, а ціна стоїть
    const l = s.kl.at(-1), p1 = s.kl.at(-2);
    if (m.vx > 3 && l && p1 && Math.abs(l[3] / p1[3] - 1) < .008)
      out.push({ kind: 'acc', coin: b, sym: s.symbol, score: 45 + Math.min(20, m.vx * 3),
        title: `Обсяг ×${m.vx.toFixed(1)} до середнього, а ціна майже не рухається`,
        why: 'Великий гравець може набирати або розвантажувати позицію. Часто передує різкому руху.', trigger: `Дивитись, куди пробʼє: ${fp(l[1])} / ${fp(l[2])}`, horizon: 'години' });
  }

  // 5) нові монети (лістинг ф'ючерсу за останні 14 днів)
  const newSet = new Map((LAST?.fresh || []).map(f => [f.base, f.t]));
  for (const s of SNAP.values()) if (s.kl.length && s.kl.length < 290) { const b = base(s.symbol); if (!newSet.has(b)) newSet.set(b, s.kl[0][5]); }
  for (const [b, t] of newSet) {
    const d = (Date.now() - t) / 864e5, a = all[b], m = mk(b); if (!a && !m) continue;
    out.push({ kind: 'new', coin: b, sym: m?.symbol, score: 50 - d * 2 + Math.min(20, Math.abs(a?.chg ?? m?.chg ?? 0) / 2),
      title: `Новий ф'ючерс: торгується ${d < 1 ? 'менше доби' : Math.round(d) + ' дн'} · за добу ${(a?.chg ?? m?.chg ?? 0) > 0 ? '+' : ''}${(a?.chg ?? m?.chg ?? 0).toFixed(1)}%`,
      why: 'Нові монети найволатильніші: мало історії, низька ліквідність, різкі пампи й проливи. Ризик дуже високий.', trigger: 'Тільки малий розмір позиції і широкий стоп.', horizon: 'кілька днів' });
  }
  return out.sort((a, b) => b.score - a.score);
}

const TREE = 'https://news.treeofalpha.com/api/news?limit=60';
const RSS = ['https://cointelegraph.com/rss', 'https://www.coindesk.com/arc/outboundfeeds/rss/'];
const HI = /\b(ETF|SEC|Fed|FOMC|rate (cut|hike)|interest rate|CPI|inflation|tariff|hack(ed)?|exploit|drain|stolen|list(s|ing)?|delist|approv|ban|lawsuit|bankrupt|liquidat|reserve|treasury|Trump|Powell|BlackRock|halt|emergency|launch(es)? futures)\b/i;

function normTree(x) {
  const isX = x.source === 'Twitter';
  let author = x.sourceName || x.source || '', handle = '', text = x.en || x.title || '';
  const m = /^(.*?)\s*\(@([A-Za-z0-9_]+)\):\s*([\s\S]*)$/.exec(x.title || '');
  if (m) { author = m[1]; handle = m[2]; text = m[3]; }
  else { const n = /^([A-Z0-9 .&'-]{2,40}):\s*(.*)$/s.exec(text); if (n) { author = n[1]; text = n[2]; } }
  const url = isX && handle && x._id && /^\d+$/.test(x._id) ? `https://x.com/${handle}/status/${x._id}` : x.url;
  return { id: 't' + x._id, t: x.time, isX, author, handle, text, url, icon: x.icon || '', fp: x.firstPrice || null, kind: x.kind || '', venue: x.venue || '', imp: x.importance || 0, src: x.source || '', coins: [...new Set((x.suggestions || []).map(s => s.coin))].slice(0, 4) };
}

// ---------- БОТ: віртуальні угоди з поясненнями (паперова торгівля, без реальних грошей)
let BOT_NOTIFY = () => {}, BOT_DONE = () => {};
const BOT = { maxOpen: 5, cooldown: 6 * 3600e3, timeout: 48 * 3600e3, fee: .0005, minConf: .35 };
let J = load('fs-journal', { on: true, start: Date.now(), trades: [] }), ARMED = load('fs-armed', {});
const saveJ = () => store('fs-journal', J);
const AG_EXPL = {
  'Моментум': 'дивиться, хто контролює рух: де ціна відносно середніх EMA20/EMA50, чи пробито добовий діапазон і чи підтверджує обсяг',
  'Відкритий інтерес': 'показує, чи заходять у рух нові гроші: якщо OI росте разом з ціною, рух підживлюється свіжими позиціями',
  'Фінансування': 'показує, хто переплачує за позицію: коли натовп масово в одну сторону, ринок часто йде проти нього',
  'Сентимент': 'показує перекіс роздрібних трейдерів: коли майже всі в лонгах або шортах, це паливо для руху навпаки',
};
const usd = x => (x < 0 ? '−' : '+') + '$' + Math.abs(x).toFixed(2);

function sizePlan(e, stop, d, c) {
  const riskUsd = c.bal * c.risk / 100, qty = riskUsd / Math.abs(e - stop), notional = qty * e;
  return { riskUsd, qty, notional, lev: Math.max(1, notional / (c.bal * .2)), tp1: e + d * Math.abs(e - stop), tp2: e + d * 2 * Math.abs(e - stop) };
}
function riskText(t) {
  const dist = Math.abs(t.entry - t.stop0) / t.entry * 100;
  return `Ризик-план. Вхід ${fp(t.entry)}, стоп ${fp(t.stop0)} (${dist.toFixed(2)}% від ціни). ${t.stopWhy} `
    + `Перша ціль ${fp(t.tp1)} (1R) — там стоп переноситься в беззбиток, щоб угода вже не могла стати збитковою. Друга ціль ${fp(t.tp2)} (2R): потенційний прибуток удвічі більший за ризик. `
    + `Розмір: ризикую $${t.riskUsd.toFixed(2)} (${t.riskPct}% депозиту) ÷ відстань до стопу = позиція $${fm(t.notional)}, плече x${t.lev.toFixed(1)}. Якщо за 48 год жодна ціль не досягнута — закриваю по ринку.`;
}

function openTrade(t, c) {
  t.id = Date.now() + t.coin; t.riskPct = c.risk; t.status = 'open'; t.stop = t.stop0; t.be = false; t.mfe = 0; t.mae = 0; t.lastBar = 0; t.events = [];
  J.trades.unshift(t); saveJ();
  report({ id: 'tr' + t.id, bot: true, isX: false, author: `Бот: ${t.d > 0 ? 'LONG' : 'SHORT'} ${t.coin}`, handle: '', text: `Вхід ${fp(t.entry)}, стоп ${fp(t.stop0)}, ціль ${fp(t.tp2)}. ${t.headline}` });
}

function botEntries(R, data, c, ctx, NEWS) {
  if (!J.on) return;
  const src = /Binance/.test(data.source) ? 'bn' : 'hl', now = Date.now();
  const busy = new Set(J.trades.filter(t => t.kind !== 'scalp' && (t.status === 'open' || now - (t.closedAt || 0) < BOT.cooldown)).map(t => t.coin));
  let open = J.trades.filter(t => t.status === 'open' && t.kind !== 'scalp').length;

  // 1) сетапи, на яких згодні ≥2 агенти і які не були збитковими на історії
  for (const s of R.setups) {
    const coin = base(s.symbol); if (open >= BOT.maxOpen || busy.has(coin)) continue;
    const regime = regimeOf(R.market);
    if (s.conf < (J.learn?.minConf ?? BOT.minConf) || (s.bt.n >= 5 && s.bt.R < 0) || !allowed(J.learn, { kind: 'setup', d: s.d, regime })) continue;
    const e = s.plan.e, stop = s.plan.stop, sz = sizePlan(e, stop, s.d, c), dirW = s.d > 0 ? 'ВГОРУ (LONG)' : 'ВНИЗ (SHORT)';
    openTrade({ kind: 'setup', agents: s.agree.map(g => g.agent), regime, coin, sym: s.symbol, src, d: s.d, entry: e, stop0: stop, ...sz, openedAt: now, conf: s.conf,
      headline: `Згодні агенти: ${s.agree.map(g => g.agent).join(', ')}.`,
      stopWhy: `Стоп на 1.5 ATR (середній погодинний розмах ${s.plan.atrp.toFixed(2)}%) — далі за звичайний шум; якщо ціна туди дійшла, ідея зламана.`,
      why: [
        `Чому ${dirW}. ${s.agree.length} з 4 агентів незалежно вказали в один бік, сумарна впевненість ${(s.conf * 100).toFixed(0)}%.`,
        ...s.agree.map(g => `• ${g.agent} (${AG_EXPL[g.agent]}): ${g.why}.`),
        s.against.length ? `Проти були: ${s.against.map(g => `${g.agent} — ${g.why}`).join('; ')}. Тому впевненість не максимальна.` : 'Жоден агент не був проти.',
        J.learn?.n ? `Мій досвід: ${J.learn.n} закритих угод за 14 днів; вага агентів зараз — ${s.agree.map(g => `${g.agent} ×${(J.learn.mult[g.agent] ?? 1).toFixed(2)}`).join(', ')}.` : 'Мій досвід: ще вчуся, угод для висновків замало.',
        s.bt.n ? `Історія: на цій монеті такий сигнал за ${s.bt.days} дн дав ${s.bt.n} угод (${s.bt.win} в плюс, ${s.bt.loss} в мінус), разом ${s.bt.R > 0 ? '+' : ''}${s.bt.R.toFixed(1)}R — не збитковий, тому беру.` : 'Історії схожих сигналів на цій монеті немає — беру з обережністю.',
        `Контекст ринку в момент входу: ${ctx}`,
      ],
      invalid: s.d > 0 ? `Ідея скасовується, якщо ціна закріпиться нижче ${fp(stop)} — тоді покупці втратили контроль.` : `Ідея скасовується, якщо ціна закріпиться вище ${fp(stop)} — тоді продавці втратили контроль.` }, c);
    busy.add(coin); open++;
  }

  // 2) пробій «стиснутої пружини»: запамʼятовуємо діапазон і чекаємо виходу з нього
  for (const x of buildRadar(NEWS, R.market, data).filter(x => x.kind === 'squeeze')) {
    const s = SNAP.get(x.sym), q = s && squeeze(s.kl); if (!q) continue;
    if (!ARMED[x.coin]) ARMED[x.coin] = { hi: q.hi, lo: q.lo, t: now, rank: q.rank, days: Math.round(s.kl.length / 24), sym: x.sym, hint: x.why };
  }
  for (const [coin, a] of Object.entries(ARMED)) {
    if (now - a.t > 72 * 3600e3) { delete ARMED[coin]; continue; }
    const m = R.market.find(z => z.base === coin); if (!m || busy.has(coin) || open >= BOT.maxOpen) continue;
    const d = m.price > a.hi * 1.002 ? 1 : m.price < a.lo * .998 ? -1 : 0; if (!d) continue;
    const e = m.price, stop = d > 0 ? a.lo : a.hi, sz = sizePlan(e, stop, d, c), regime = regimeOf(R.market);
    if (!allowed(J.learn, { kind: 'breakout', d, regime })) continue;
    if (Math.abs(e - stop) / e > .08) { delete ARMED[coin]; continue; } // надто широкий діапазон — ризик непропорційний
    openTrade({ kind: 'breakout', agents: [], regime, coin, sym: m.symbol, src, d, entry: e, stop0: stop, ...sz, openedAt: now, conf: null,
      headline: `Пробій стиснутого діапазону ${d > 0 ? 'вгору' : 'вниз'}.`,
      stopWhy: `Стоп за протилежною межею діапазону: якщо ціна повернулась туди, пробій був фальшивим.`,
      why: [
        `Чому ${d > 0 ? 'ВГОРУ (LONG)' : 'ВНИЗ (SHORT)'}. Монета довго стояла у вузькому діапазоні ${fp(a.lo)}–${fp(a.hi)}: волатильність була в нижніх ${(a.rank * 100).toFixed(0)}% за ${a.days} днів. Після такого затишшя ринок зазвичай робить сильний рух, але напрям заздалегідь невідомий.`,
        `Тому я не вгадував, а чекав: ціна вийшла ${d > 0 ? 'вище верхньої' : 'нижче нижньої'} межі (${fp(d > 0 ? a.hi : a.lo)}) — ринок сам показав напрям. Іду за пробоєм.`,
        `Що ще було на графіку: ${a.hint}`,
        `Контекст ринку в момент входу: ${ctx}`,
      ],
      invalid: `Ідея скасовується, якщо ціна повернеться в діапазон і пробʼє ${fp(stop)} — це фальшивий пробій.` }, c);
    delete ARMED[coin]; busy.add(coin); open++;
  }
  store('fs-armed', ARMED);
}

// супровід відкритих угод по 5-хв свічках (працює і заднім числом, якщо сайт був закритий)
async function bars5(t) {
  const from = Math.max(t.openedAt - 60e3, t.lastBar + 1), tf = t.tf || '5m';
  if (t.src === 'bn') return (await getJ(q(BN + '/fapi/v1/klines', { symbol: t.sym, interval: tf, startTime: from, limit: 1000 }))).map(k => [+k[1], +k[2], +k[3], +k[4], 0, k[0]]);
  return (await postJ({ type: 'candleSnapshot', req: { coin: t.coin, interval: tf, startTime: from, endTime: Date.now() } })).map(k => [+k.o, +k.h, +k.l, +k.c, 0, k.t]);
}
function closeTrade(t, price, at, reason) {
  t.status = 'closed'; t.exit = price; t.closedAt = at; t.reason = reason;
  t.pnl = t.qty * (price - t.entry) * t.d - t.notional * BOT.fee * 2; t.R = t.pnl / t.riskUsd;
  const mfe = t.mfe / Math.abs(t.entry - t.stop0), mae = t.mae / Math.abs(t.entry - t.stop0), h = (at - t.openedAt) / 3600e3;
  const lesson = reason === 'tp2' ? 'План відпрацював повністю: ціна дійшла до другої цілі.'
    : reason === 'be' ? 'Ціна дала першу ціль, стоп переніс у беззбиток, потім ринок розвернувся. Капітал збережено — це правильна поведінка.'
    : reason === 'stop' ? (mfe >= .5 ? `Ціна спершу пішла в наш бік (до ${mfe.toFixed(2)}R, перша ціль — 1R), але розвернулась. Рух був, але швидко видихся.` : mfe >= .2 ? 'Ціна трохи пройшла в наш бік і розвернулась — сигнал виявився слабким. Збиток обмежений запланованим ризиком.' : 'Сигнал не підтвердився: ціна майже одразу пішла проти. Збиток обмежений запланованим ризиком.')
    : `За ${t.kind === 'scalp' ? '10 хв' : '48 год'} жодна ціль не досягнута — закрито по ринку з результатом ${((price - t.entry) * t.d / Math.abs(t.entry - t.stop0)).toFixed(2)}R до комісії.`;
  t.post = `Закрито через ${h < 1 ? Math.max(1, Math.round(h * 60)) + ' хв' : h.toFixed(1) + ' год'}. Найкраще ціна йшла на нашу користь на ${(mfe).toFixed(2)}R, найгірше проти — на ${(mae).toFixed(2)}R. ${lesson}`;
  report({ id: 'cl' + t.id, bot: true, isX: false, author: `Бот закрив ${t.coin}`, handle: '', text: `${t.pnl >= 0 ? 'Прибуток' : 'Збиток'} $${t.pnl.toFixed(2)} (${t.R > 0 ? '+' : ''}${t.R.toFixed(2)}R). ${lesson}` });
}
let managing = false;
async function botManage() {
  if (managing) return; managing = true;
  for (const t of J.trades.filter(t => t.status === 'open')) {
    let bars = []; try { bars = await bars5(t); } catch { continue; }
    for (const [o, h, l, c, , bt] of bars) {
      const dur = t.tf === '1m' ? 60e3 : 5 * 60e3;
      if (bt < t.openedAt || bt + dur > Date.now()) continue; // лише повні свічки після входу
      t.lastBar = bt;
      const fav = t.d > 0 ? h - t.entry : t.entry - l, adv = t.d > 0 ? t.entry - l : h - t.entry;
      t.mfe = Math.max(t.mfe, fav); t.mae = Math.max(t.mae, adv);
      const hitStop = t.d > 0 ? l <= t.stop : h >= t.stop, hitTp1 = t.d > 0 ? h >= t.tp1 : l <= t.tp1, hitTp2 = t.d > 0 ? h >= t.tp2 : l <= t.tp2;
      if (hitStop) { closeTrade(t, t.stop, bt, t.be ? 'be' : 'stop'); break; }           // песимістично: стоп перевіряємо першим
      if (hitTp2) { closeTrade(t, t.tp2, bt, 'tp2'); break; }
      if (hitTp1 && !t.be) { t.be = true; t.stop = t.entry; t.events.push(`${new Date(bt).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}: перша ціль ${fp(t.tp1)} досягнута — стоп у беззбиток.`); }
      if (bt + dur - t.openedAt >= (t.maxHold || BOT.timeout)) { closeTrade(t, c, bt + dur, 'time'); break; }
    }
  }
  managing = false; saveJ(); BOT_DONE();
}


// ======================================================================
// НАВЧАННЯ: бот дивиться на свої закриті угоди за 14 днів і підлаштовується
// ======================================================================
const BASE_W = Object.fromEntries(Object.entries(AGENTS).map(([k, a]) => [k, a.w]));
const SEG_NAME = k => ({ 'kind:setup': 'сетапи агентів', 'kind:breakout': 'пробої пружин', 'dir:1': 'лонги', 'dir:-1': 'шорти',
  'ctx:1:1': 'лонги при висхідному BTC', 'ctx:1:-1': 'лонги при низхідному BTC', 'ctx:1:0': 'лонги, коли BTC без тренду',
  'kind:scalp': 'скальпінг', 'ctx:-1:1': 'шорти при висхідному BTC', 'ctx:-1:-1': 'шорти при низхідному BTC', 'ctx:-1:0': 'шорти, коли BTC без тренду' }[k] || k);
const regimeOf = market => market.find(x => /^BTC/.test(x.symbol))?.trend ?? 0;
const avgR = s => s.R / s.n;

function learn(J) {
  const now = Date.now(), done = J.trades.filter(t => t.status === 'closed' && now - t.closedAt < 14 * 864e5);
  const seg = {}, add = (k, r) => { seg[k] = seg[k] || { n: 0, R: 0 }; seg[k].n++; seg[k].R += r; };
  // скальп має власну статистику (kind:scalp, agent:Скальп-…), щоб не впливати на висновки по основних угодах
  for (const t of done) { (t.agents || []).forEach(a => add('agent:' + a, t.R)); add('kind:' + t.kind, t.R); if (t.kind !== 'scalp') { add('dir:' + t.d, t.R); if (t.regime != null) add(`ctx:${t.d}:${t.regime}`, t.R); } }
  const L = { at: now, n: done.length, seg, mult: {}, blocked: [], minConf: BOT.minConf, lessons: [] };
  // ваги агентів: середній R зі «стисканням» до нуля (5 уявних нульових угод), щоб не реагувати на випадковість
  for (const a of Object.keys(BASE_W)) {
    const s = seg['agent:' + a], m = cl(1 + .8 * (s ? s.R / (s.n + 5) : 0), .4, 1.6);
    L.mult[a] = m; AGENTS[a].w = BASE_W[a] * m;
    if (s && s.n >= 3) L.lessons.push(`${a}: ${avgR(s) >= 0 ? '+' : ''}${avgR(s).toFixed(2)}R в середньому за ${s.n} угод → вага ${BASE_W[a].toFixed(2)} → ${(BASE_W[a] * m).toFixed(2)}${m > 1.05 ? ' (довіряю більше)' : m < .95 ? ' (довіряю менше)' : ''}.`);
  }
  // збиткові ситуації тимчасово блокуються (поки старі угоди не вийдуть з 14-денного вікна)
  for (const [k, s] of Object.entries(seg)) if (!k.startsWith('agent:') && s.n >= 8 && avgR(s) < -.4) {
    L.blocked.push(k); L.lessons.push(`Тимчасово не торгую: ${SEG_NAME(k)} — ${avgR(s).toFixed(2)}R в середньому за ${s.n} угод.`);
  }
  for (const [k, s] of Object.entries(seg)) if (k.startsWith('agent:Скальп')) {
    L.lessons.push(`${k.slice(6)}: ${avgR(s) >= 0 ? '+' : ''}${avgR(s).toFixed(2)}R в середньому за ${s.n} угод${s.n >= 10 && avgR(s) < -.3 ? ' — не працює, тимчасово вимкнено (спробую знову, коли старі угоди вийдуть з 14-денного вікна)' : ''}.`);
    if (s.n >= 10 && avgR(s) < -.3) L.blocked.push(k);
  }
  for (const [k, s] of Object.entries(seg)) if (!k.startsWith('agent:') && s.n >= 5 && avgR(s) > .3) L.lessons.push(`Добре працює: ${SEG_NAME(k)} — +${avgR(s).toFixed(2)}R за ${s.n} угод.`);
  // поріг впевненості від останніх 20 угод
  const last20 = done.filter(t => t.kind !== 'scalp').slice(0, 20);
  if (last20.length >= 10) { const m = last20.reduce((a, t) => a + t.R, 0) / last20.length;
    if (m < -.15) { L.minConf = .45; L.lessons.push(`Останні ${last20.length} угод у мінусі (${m.toFixed(2)}R) — підняв поріг впевненості до 45%, беру лише сильніші сигнали.`); }
    else if (m > .3) { L.minConf = .3; L.lessons.push(`Останні ${last20.length} угод у плюсі (+${m.toFixed(2)}R) — знизив поріг впевненості до 30%.`); } }
  if (done.length < 10) L.lessons.unshift(`Поки мало даних: ${done.length} закритих угод за 14 днів. Висновки стануть надійними після ~20–30 угод.`);
  // прогнози: які фактори частіше вгадували напрям BTC
  L.fw = {}; const fx = {};
  for (const f of (J.fc || []).filter(f => f.res != null && f.fx)) for (const [k, v] of Object.entries(f.fx)) if (v) { fx[k] = fx[k] || { n: 0, hit: 0 }; fx[k].n++; if (Math.sign(v) === Math.sign(f.mv)) fx[k].hit++; }
  for (const k of Object.keys(VIEW_W)) { const s = fx[k], acc = s ? (s.hit + 2) / (s.n + 4) : .5; L.fw[k] = VIEW_W[k] * (.5 + acc);
    if (s && s.n >= 5) L.lessons.push(`Прогнози: фактор «${VIEW_NAME[k]}» вгадав напрям ${s.hit} з ${s.n} разів → вага ${(VIEW_W[k]).toFixed(2)} → ${L.fw[k].toFixed(2)}.`); }
  J.learn = L; return L;
}
const allowed = (L, t) => !(L?.blocked || []).some(k => k === 'kind:' + t.kind || (t.kind !== 'scalp' && (k === 'dir:' + t.d || k === `ctx:${t.d}:${t.regime}`)));

// ======================================================================
// ПОГЛЯД НА РИНОК і прогноз BTC на 24 год (з самоперевіркою)
// ======================================================================
const VIEW_W = { trend: .3, long: .2, mom: .2, breadth: .2, crowd: .1 };
const VIEW_NAME = { trend: 'тренд BTC (EMA20/50)', long: 'довгий тренд (EMA200)', mom: 'імпульс за добу', breadth: 'ширина ринку', crowd: 'перекіс натовпу (фандинг)' };
function marketView(R, NEWS, L) {
  const m = R.market, up = m.filter(x => x.chg > 0).length, br = m.length ? up / m.length : .5;
  const avgF = m.filter(x => x.funding != null).reduce((a, x, _, arr) => a + x.funding / arr.length, 0);
  const btc = m.find(x => /^BTC/.test(x.symbol)), s = btc && SNAP.get(btc.symbol), c = s ? s.kl.map(k => k[3]) : [];
  const e200 = c.length > 200 ? ema(c, 200).at(-1) : null;
  const fx = { trend: btc?.trend || 0, long: e200 ? Math.sign(c.at(-1) - e200) : 0, mom: btc ? cl(btc.chg / 3, -1, 1) : 0, breadth: cl((br - .5) * 2, -1, 1), crowd: avgF > .0003 ? -1 : avgF < -.0001 ? 1 : 0 };
  const W = L?.fw && Object.keys(L.fw).length ? L.fw : VIEW_W, sumW = Object.values(W).reduce((a, b) => a + b, 0);
  const score = Object.keys(fx).reduce((a, k) => a + W[k] * fx[k], 0) / sumW;
  const bias = score > .2 ? 1 : score < -.2 ? -1 : 0;
  const reasons = [
    fx.trend ? `BTC у ${fx.trend > 0 ? 'висхідному' : 'низхідному'} тренді на годинних свічках` : 'BTC без чіткого короткого тренду',
    fx.long ? `ціна ${fx.long > 0 ? 'вище' : 'нижче'} 200-годинної середньої — ${fx.long > 0 ? 'старший тренд вгору' : 'старший тренд вниз'}` : '',
    btc ? `за добу ${btc.chg > 0 ? '+' : ''}${btc.chg.toFixed(1)}%` : '',
    `${up} з ${m.length} монет у плюсі`,
    fx.crowd ? `натовп у ${fx.crowd < 0 ? 'лонгах (ризик проливу)' : 'шортах (ризик сквізу вгору)'}` : 'фандинг нейтральний',
  ].filter(Boolean);
  const hiNews = (NEWS || []).filter(n => n.hi && Date.now() - n.t < 3600e3).length;
  const text = [
    btc ? `BTC ${btc.trend > 0 ? 'у висхідному тренді' : btc.trend < 0 ? 'у низхідному тренді' : 'без чіткого тренду'} (RSI ${btc.rsi?.toFixed(0) ?? '—'}, ${btc.chg > 0 ? '+' : ''}${btc.chg.toFixed(1)}% за добу)` : '',
    `${up} з ${m.length} монет у плюсі — ${br > .65 ? 'ринок сильний' : br < .35 ? 'ринок слабкий' : 'ринок змішаний'}`,
    avgF > .0003 ? 'фандинг високий: натовп у лонгах, можливі різкі проливи' : avgF < -.0001 ? 'фандинг відʼємний: натовп у шортах, можливий сквіз' : 'фандинг нейтральний',
    R.setups.length ? `${R.setups.length} сетап(и) з підтвердженням агентів` : 'сильних сетапів немає — краще чекати',
    hiNews ? `важливих новин за годину: ${hiNews}` : '',
  ].filter(Boolean).join(' · ') + '.';
  return { score, bias, fx, reasons, text, btc: btc ? { price: btc.price, sym: btc.symbol } : null };
}
const BIAS = b => b > 0 ? 'ВГОРУ' : b < 0 ? 'ВНИЗ' : 'БОКОВИК';
function forecastTick(J, view) {
  J.fc = J.fc || []; const now = Date.now(), s = view.btc && SNAP.get(view.btc.sym);
  for (const f of J.fc) if (f.res == null && now - f.t >= 24 * 3600e3 && s) {
    const bar = s.kl.find(k => k[5] >= f.t + 24 * 3600e3); if (!bar) continue;
    f.p2 = bar[0]; f.mv = (f.p2 / f.p - 1) * 100;
    f.res = f.bias === 0 ? Math.abs(f.mv) < 1.5 : Math.sign(f.mv) === f.bias;
    report({ id: 'fe' + f.t, bot: true, author: `Прогноз ${f.res ? 'справдився ✓' : 'не справдився ✗'}`, text: `Казав ${BIAS(f.bias)} від ${fp(f.p)}, за добу BTC ${f.mv > 0 ? '+' : ''}${f.mv.toFixed(2)}% (${fp(f.p2)}).` });
  }
  if (view.btc && (!J.fc[0] || now - J.fc[0].t >= 4 * 3600e3)) {
    J.fc.unshift({ t: now, p: view.btc.price, bias: view.bias, score: view.score, fx: view.fx, why: view.reasons });
    report({ id: 'fc' + now, bot: true, author: `Прогноз BTC на 24 год: ${BIAS(view.bias)}`, text: `Від ${fp(view.btc.price)}. Чому: ${view.reasons.join('; ')}.` });
  }
  J.fc = J.fc.slice(0, 200);
}

// щоденник бота: кожна дія потрапляє в журнал і (в браузері) у сповіщення
function report(n) { J.log = J.log || []; J.log.unshift({ t: Date.now(), title: n.author, text: n.text }); J.log = J.log.slice(0, 300); BOT_NOTIFY(n); }

// повний цикл для сервера (GitHub Actions): дані → навчання → аналіз → угоди → прогноз
async function runCycle(c) {
  let data;
  try { data = await fetchBinance(c.top); } catch { data = await fetchHL(c.top); }
  let news = []; try { news = (await getJ('https://news.treeofalpha.com/api/news?limit=150', 20000)).map(normTree); news.forEach(markHi); } catch {}
  const L = learn(J);
  const R = analyze(data, c), view = marketView(R, news, L);
  await botManage();
  botEntries(R, data, c, view.text, news);
  forecastTick(J, view);
  J.view = { t: Date.now(), text: view.text, bias: view.bias, score: view.score, reasons: view.reasons, source: data.source };
  J.server = { t: Date.now(), source: data.source, coins: data.snaps.length };
  saveJ();
  return { data, R, view, news };
}
function markHi(it) { it.hi = it.imp >= 7.5 || /listing/.test(it.kind) || HI.test(it.text) || /UPBIT|BITHUMB|BINANCE|COINBASE/.test(it.author) && /list/i.test(it.text); return it; }

globalThis.Engine = { fetchBinance, fetchHL, analyze, buildRadar, botEntries, botManage, learn, marketView, forecastTick, runCycle, normTree, markHi,
  getJ: () => J, setJ: x => { J = x; }, setHooks: (n, d) => { BOT_NOTIFY = n; BOT_DONE = d; } };


// ======================================================================
// СКАЛЬПІНГ: угоди на 1-хв свічках, тримаємо максимум 10 хв
// ======================================================================
const SCALP = { maxOpen: 3, cooldown: 20 * 60e3, hold: 10 * 60e3, minStop: .005, coins: 12, slip: .0002, look: 30, vx: 5, stretch: 4 };
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);

async function fetchScalp(src, coin, sym) {
  const now = Date.now();
  if (src === 'bn') {
    const [kl, bk] = await Promise.all([getJ(q(BN + '/fapi/v1/klines', { symbol: sym, interval: '1m', limit: 120 })), getJ(q(BN + '/fapi/v1/depth', { symbol: sym, limit: 20 })).catch(() => null)]);
    return { kl: kl.map(k => [+k[1], +k[2], +k[3], +k[4], +k[5], k[0]]), book: bk && { bid: bk.bids.reduce((a, b) => a + +b[1], 0), ask: bk.asks.reduce((a, b) => a + +b[1], 0) } };
  }
  const [kl, bk] = await Promise.all([postJ({ type: 'candleSnapshot', req: { coin, interval: '1m', startTime: now - 120 * 60e3, endTime: now } }), postJ({ type: 'l2Book', coin }).catch(() => null)]);
  const sum = a => a.slice(0, 10).reduce((x, l) => x + +l.sz, 0);
  return { kl: kl.map(k => [+k.o, +k.h, +k.l, +k.c, +k.v, k.t]), book: bk?.levels && { bid: sum(bk.levels[0]), ask: sum(bk.levels[1]) } };
}

// сигнал по закритих 1-хв свічках (kl без поточної незакритої)
function scalpSignal(kl, book) {
  if (kl.length < 60) return null;
  const c = kl.map(k => k[3]), v = kl.map(k => k[4]), L = kl.length - 1, k = kl[L];
  const A = atr(kl.slice(-40), 14), e20 = ema(c, 20)[L], r = rsi(c.slice(-80), 7);
  const prev = kl.slice(L - SCALP.look, L), hi = Math.max(...prev.map(x => x[1])), lo = Math.min(...prev.map(x => x[2]));
  const vx = v[L] / (mean(v.slice(L - 30, L)) || 1), body = Math.abs(k[3] - k[0]) / ((k[1] - k[2]) || 1);
  const imb = book && book.bid + book.ask ? book.bid / (book.bid + book.ask) : null;
  let d = 0, pattern = '';
  if (k[3] > hi && vx >= SCALP.vx && body >= .6 && k[3] > k[0]) { d = 1; pattern = 'пробій'; }
  else if (k[3] < lo && vx >= SCALP.vx && body >= .6 && k[3] < k[0]) { d = -1; pattern = 'пробій'; }
  else if (r < 12 && e20 - k[3] > SCALP.stretch * A) { d = 1; pattern = 'відскок'; }
  else if (r > 88 && k[3] - e20 > SCALP.stretch * A) { d = -1; pattern = 'відскок'; }
  if (!d) return null;
  if (imb != null) { if (pattern === 'пробій' && (d > 0 ? imb < .5 : imb > .5)) return null; if (pattern === 'відскок' && (d > 0 ? imb < .35 : imb > .65)) return null; }
  return { d, pattern, A, e20, r, hi, lo, vx, body, imb, k };
}

function scalpPlan(sig, price) {
  const d = sig.d, e = price * (1 + d * SCALP.slip);
  let dist = sig.pattern === 'пробій' ? 1.2 * sig.A : Math.abs(e - (d > 0 ? sig.k[2] : sig.k[1])) + .5 * sig.A;
  dist = Math.max(dist, e * SCALP.minStop);
  return { e, stop: e - d * dist, dist };
}

function scalpWhy(coin, sig, p, sz, ctx) {
  const dirW = sig.d > 0 ? 'ВГОРУ (LONG)' : 'ВНИЗ (SHORT)', feeR = (2 * BOT.fee * p.e) / p.dist;
  const book = sig.imb == null ? 'Стакан недоступний — фільтр стакана пропущено.' : `Стакан (10 рівнів): ${(sig.imb * 100).toFixed(0)}% обсягу на покупку, ${((1 - sig.imb) * 100).toFixed(0)}% на продаж — ${sig.d > 0 ? (sig.imb > .55 ? 'покупці переважають, це підтримує лонг' : 'без сильного перекосу проти нас') : (sig.imb < .45 ? 'продавці переважають, це підтримує шорт' : 'без сильного перекосу проти нас')}.`;
  return [
    sig.pattern === 'пробій'
      ? `Чому ${dirW}. Хвилинна свічка закрилась ${sig.d > 0 ? 'вище максимуму' : 'нижче мінімуму'} останніх ${SCALP.look} хвилин (${fp(sig.d > 0 ? sig.hi : sig.lo)}) з обсягом ×${sig.vx.toFixed(1)} до середнього і «повним тілом» (${(sig.body * 100).toFixed(0)}% свічки). Це ознака, що в ${sig.d > 0 ? 'покупки' : 'продажі'} зайшли великі гроші — короткий імпульс часто продовжується ще кілька хвилин.`
      : `Чому ${dirW}. Ціна різко ${sig.d > 0 ? 'впала' : 'злетіла'}: RSI(7) на 1-хв свічках ${sig.r.toFixed(0)} (${sig.d > 0 ? 'перепроданість' : 'перекупленість'}), відрив від середньої EMA20 — ${(Math.abs(sig.k[3] - sig.e20) / sig.A).toFixed(1)} ATR. Після такого ривка ціна часто швидко відкочується назад до середньої — граю цей відкат.`,
    book,
    `Ризик-план скальпу. Вхід ${fp(p.e)} (з урахуванням прослизання 0.02%), стоп ${fp(p.stop)} (${(p.dist / p.e * 100).toFixed(2)}%), ${sig.pattern === 'пробій' ? 'на 1.2 хвилинного ATR — за межею шуму' : 'за екстремумом свічки, від якої граю відкат'}. Ціль 1 — ${fp(p.e + sig.d * p.dist)} (стоп у беззбиток), ціль 2 — ${fp(p.e + sig.d * 2 * p.dist)}. Тримаю максимум 10 хвилин, потім закриваю по ринку.`,
    `Комісія вхід+вихід зʼїдає ${feeR.toFixed(2)}R — тому стоп не менше 0.5% ціни, інакше скальп не має сенсу. Ризикую $${sz.riskUsd.toFixed(2)}, позиція $${fm(sz.notional)}, плече x${sz.lev.toFixed(1)}.`,
    `Чесно: це демо-експеримент. На історії (3.5 дні, 12 монет) прості 5–10-хвилинні скальпи були збиткові через шум і комісії; бот перевіряє, чи це зміниться, і сам вимкне скальп, якщо збитки продовжаться.`,
    `Контекст ринку: ${ctx}`,
  ];
}

async function scalpTick(market, src, c, ctx) {
  if (!J.on) return 0;
  const now = Date.now(), L = J.learn;
  const openS = J.trades.filter(t => t.status === 'open' && t.kind === 'scalp');
  const busy = new Set(J.trades.filter(t => t.kind === 'scalp' && (t.status === 'open' || now - (t.closedAt || 0) < SCALP.cooldown)).map(t => t.coin));
  const coins = [...market].sort((a, b) => b.vol - a.vol).slice(0, SCALP.coins).filter(m => !busy.has(m.base));
  let opened = 0;
  const res = await pool(coins, 4, m => fetchScalp(src, m.base, m.symbol).then(x => ({ m, ...x })));
  for (const r of res.filter(Boolean)) {
    if (openS.length + opened >= SCALP.maxOpen) break;
    const closed = r.kl.filter(k => k[5] + 60e3 <= now), sig = scalpSignal(closed, r.book); if (!sig) continue;
    const agentName = 'Скальп-' + sig.pattern;
    if ((L?.blocked || []).includes('agent:' + agentName) || !allowed(L, { kind: 'scalp', d: sig.d, regime: regimeOf(market) })) continue;
    const price = r.kl.at(-1)[3], p = scalpPlan(sig, price), sz = sizePlan(p.e, p.stop, sig.d, c);
    openTrade({ kind: 'scalp', tf: '1m', maxHold: SCALP.hold, agents: [agentName], regime: regimeOf(market), pattern: sig.pattern, coin: r.m.base, sym: r.m.symbol, src, d: sig.d,
      entry: p.e, stop0: p.stop, ...sz, openedAt: now, conf: null,
      headline: `Скальп: ${sig.pattern} на 1-хв графіку.`,
      stopWhy: sig.pattern === 'пробій' ? 'Стоп на 1.2 хвилинного ATR.' : 'Стоп за екстремумом свічки.',
      why: scalpWhy(r.m.base, sig, p, sz, ctx),
      invalid: sig.pattern === 'пробій' ? `Ідея скасовується, якщо ціна повернеться ${sig.d > 0 ? 'нижче' : 'вище'} ${fp(sig.d > 0 ? sig.hi : sig.lo)} — пробій фальшивий.` : `Ідея скасовується, якщо ${sig.d > 0 ? 'падіння' : 'ріст'} продовжиться за ${fp(p.stop)}.` }, c);
    opened++;
  }
  return opened;
}
Object.assign(globalThis.Engine, { scalpTick, scalpSignal, scalpPlan, fetchScalp, SCALP });
