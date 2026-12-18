"""Збір ринкових даних: публічні API Binance / Bybit (ключі не потрібні) + демо-режим."""
from __future__ import annotations

import json
import math
import random
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field

BINANCE = "https://fapi.binance.com"
BYBIT = "https://api.bybit.com"


def get_json(url: str, params: dict | None = None, timeout: float = 15):
    if params:
        url += "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "futures-scanner/0.1"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


@dataclass
class Snapshot:
    symbol: str
    price: float
    change24h: float          # %
    quote_volume: float       # USDT за 24 год
    funding: float | None     # ставка фінансування Binance, частка за 8 год (0.0001 = 0.01%)
    funding_bybit: float | None = None
    klines: list[tuple[float, float, float, float, float]] = field(default_factory=list)  # o,h,l,c,v (1h)
    oi_hist: list[float] = field(default_factory=list)  # відкритий інтерес у USDT, погодинно
    ls_ratio: float | None = None  # співвідношення лонг/шорт акаунтів


@dataclass
class MarketData:
    source: str
    snapshots: list[Snapshot]
    status: dict[str, str]  # джерело -> "ok" / текст помилки
    fetched_at: float


def _safe(fn, *a, default=None):
    try:
        return fn(*a)
    except Exception:  # noqa: BLE001 — окремий символ не має валити весь скан
        return default


def fetch_live(top: int = 40, min_volume: float = 20e6) -> MarketData:
    status: dict[str, str] = {}

    tickers = get_json(f"{BINANCE}/fapi/v1/ticker/24hr")
    premium = {p["symbol"]: float(p["lastFundingRate"]) for p in get_json(f"{BINANCE}/fapi/v1/premiumIndex")}
    status["binance"] = "ok"

    bybit_funding: dict[str, float] = {}
    try:
        res = get_json(f"{BYBIT}/v5/market/tickers", {"category": "linear"})
        for t in res["result"]["list"]:
            if t.get("fundingRate"):
                bybit_funding[t["symbol"]] = float(t["fundingRate"])
        status["bybit"] = "ok"
    except Exception as e:  # noqa: BLE001
        status["bybit"] = f"недоступно: {e}"

    rows = [t for t in tickers if t["symbol"].endswith("USDT") and float(t["quoteVolume"]) >= min_volume]
    rows.sort(key=lambda t: float(t["quoteVolume"]), reverse=True)
    rows = rows[:top]

    def build(t) -> Snapshot:
        sym = t["symbol"]
        kl = _safe(lambda: get_json(f"{BINANCE}/fapi/v1/klines", {"symbol": sym, "interval": "1h", "limit": 200}), default=[])
        oi = _safe(lambda: get_json(f"{BINANCE}/futures/data/openInterestHist", {"symbol": sym, "period": "1h", "limit": 25}), default=[])
        ls = _safe(lambda: get_json(f"{BINANCE}/futures/data/globalLongShortAccountRatio", {"symbol": sym, "period": "1h", "limit": 1}), default=[])
        return Snapshot(
            symbol=sym,
            price=float(t["lastPrice"]),
            change24h=float(t["priceChangePercent"]),
            quote_volume=float(t["quoteVolume"]),
            funding=premium.get(sym),
            funding_bybit=bybit_funding.get(sym),
            klines=[(float(k[1]), float(k[2]), float(k[3]), float(k[4]), float(k[5])) for k in kl],
            oi_hist=[float(o["sumOpenInterestValue"]) for o in oi],
            ls_ratio=float(ls[-1]["longShortRatio"]) if ls else None,
        )

    with ThreadPoolExecutor(max_workers=8) as ex:
        snaps = list(ex.map(build, rows))
    return MarketData("Binance USDT-M + Bybit (live)", snaps, status, time.time())


# ---------------------------------------------------------------- демо-дані
DEMO_SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT", "BNBUSDT", "ADAUSDT", "AVAXUSDT",
                "LINKUSDT", "SUIUSDT", "TONUSDT", "WIFUSDT", "PEPEUSDT", "ARBUSDT", "OPUSDT", "APTUSDT",
                "NEARUSDT", "INJUSDT", "TIAUSDT", "SEIUSDT"]


def fetch_demo(seed: int = 7) -> MarketData:
    """Синтетичний ринок, щоб перевірити логіку агентів без мережі. НЕ реальні ціни."""
    rnd = random.Random(seed)
    snaps = []
    for i, sym in enumerate(DEMO_SYMBOLS):
        price = 10 ** rnd.uniform(-1, 4.8)
        drift = rnd.choice([-1, 1]) * rnd.uniform(0, 0.004)
        vol = rnd.uniform(0.005, 0.02)
        kl = []
        for _ in range(200):
            o = price
            price *= math.exp(drift + rnd.gauss(0, vol))
            h = max(o, price) * (1 + abs(rnd.gauss(0, vol / 2)))
            l = min(o, price) * (1 - abs(rnd.gauss(0, vol / 2)))
            kl.append((o, h, l, price, rnd.uniform(1e4, 1e5) * (3 if rnd.random() < 0.03 else 1)))
        oi0 = rnd.uniform(5e7, 2e9)
        oi_trend = rnd.uniform(-0.15, 0.25)
        oi = [oi0 * (1 + oi_trend * j / 24) for j in range(25)]
        f = rnd.gauss(0.0001, 0.0004)
        snaps.append(Snapshot(
            symbol=sym, price=price, change24h=(kl[-1][3] / kl[-25][3] - 1) * 100,
            quote_volume=rnd.uniform(2e7, 5e9) / (i + 1) ** 0.5, funding=f,
            funding_bybit=f + rnd.gauss(0, 0.0002), klines=kl, oi_hist=oi,
            ls_ratio=rnd.uniform(0.6, 3.2),
        ))
    return MarketData("ДЕМО (синтетичні дані, не ринок)", snaps, {"demo": "ok"}, time.time())


# ---------------------------------------------------------------- Hyperliquid (перпи, без гео-блоку)
HYPERLIQUID = "https://api.hyperliquid.xyz/info"


def post_json(url: str, body: dict, timeout: float = 20):
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "User-Agent": "futures-scanner/0.1"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def fetch_hyperliquid(top: int = 40, min_volume: float = 5e6, cache_dir: str = "output") -> MarketData:
    """Hyperliquid: фандинг погодинний (переводимо в 8 год), OI тільки поточний —
    історію OI будуємо самі з кешу попередніх запусків (працює в режимі --watch)."""
    import os
    meta, ctxs = post_json(HYPERLIQUID, {"type": "metaAndAssetCtxs"})
    rows = []
    for asset, c in zip(meta["universe"], ctxs):
        if asset.get("isDelisted") or not c.get("markPx"):
            continue
        vol = float(c["dayNtlVlm"])
        if vol >= min_volume:
            rows.append((asset["name"], c, vol))
    rows.sort(key=lambda r: r[2], reverse=True)
    rows = rows[:top]

    cache_path = os.path.join(cache_dir, "hl_oi_cache.json")
    try:
        cache = json.load(open(cache_path))
    except Exception:  # noqa: BLE001
        cache = {}
    now = time.time()
    end = int(now * 1000)

    def build(r) -> Snapshot:
        coin, c, vol = r
        kl = _safe(lambda: post_json(HYPERLIQUID, {"type": "candleSnapshot", "req": {
            "coin": coin, "interval": "1h", "startTime": end - 200 * 3600_000, "endTime": end}}), default=[])
        px, prev = float(c["markPx"]), float(c["prevDayPx"] or c["markPx"])
        oi_usd = float(c["openInterest"]) * px
        hist = [(t, v) for t, v in cache.get(coin, []) if now - t <= 25 * 3600] + [(now, oi_usd)]
        cache[coin] = hist
        # беремо точку найближчу до 24 год тому; якщо історії < 6 год — OI-агент пропускає
        old = [v for t, v in hist if now - t >= 6 * 3600]
        return Snapshot(
            symbol=f"{coin}-PERP", price=px, change24h=(px / prev - 1) * 100 if prev else 0,
            quote_volume=vol, funding=float(c["funding"]) * 8,
            klines=[(float(k["o"]), float(k["h"]), float(k["l"]), float(k["c"]), float(k["v"])) for k in kl],
            oi_hist=[old[0], oi_usd] if old else [],
        )

    with ThreadPoolExecutor(max_workers=6) as ex:
        snaps = list(ex.map(build, rows))
    os.makedirs(cache_dir, exist_ok=True)
    json.dump(cache, open(cache_path, "w"))
    return MarketData("Hyperliquid perps (live)", snaps, {"hyperliquid": "ok"}, time.time())
