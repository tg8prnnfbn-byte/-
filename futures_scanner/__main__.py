"""Запуск: python -m futures_scanner [--demo] [--top 40] [--balance 1000] [--risk 1] [--watch 300]"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

from .aggregator import run_scan
from .data import fetch_demo, fetch_hyperliquid, fetch_live
from .report import render


def once(args) -> dict:
    if args.demo:
        md = fetch_demo()
    elif args.source == "hyperliquid":
        md = fetch_hyperliquid(top=args.top, cache_dir=args.out)
    else:
        try:
            md = fetch_live(top=args.top, min_volume=args.min_volume)
        except Exception as e:  # noqa: BLE001 — напр. гео-блок 451/403
            if args.source == "binance":
                raise
            print(f"Binance недоступний ({e}), перемикаюсь на Hyperliquid", file=sys.stderr)
            md = fetch_hyperliquid(top=args.top, cache_dir=args.out)
            md.status["binance"] = f"недоступно: {e}"
    result = run_scan(md, balance=args.balance, risk_pct=args.risk, min_conf=args.min_conf)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "scan.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))
    (out / "dashboard.html").write_text(render(result))

    print(f"[{time.strftime('%H:%M:%S')}] {result['source']}: {len(md.snapshots)} монет, "
          f"{len(result['setups'])} сетапів, {len(result['arbitrage'])} арбітражів → {out/'dashboard.html'}")
    for s in result["setups"][:10]:
        p = s["plan"]
        print(f"  {s['direction']:5} {s['symbol']:12} conf {s['confidence']*100:3.0f}%  "
              f"entry {p['entry']:.6g}  stop {p['stop']:.6g}  tp2 {p['tp2']:.6g}  "
              f"[{', '.join(g['agent'] for g in s['agree'])}]")
    return result


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="futures_scanner", description="Агенти-сканери ф'ючерсного ринку")
    ap.add_argument("--demo", action="store_true", help="синтетичні дані без мережі")
    ap.add_argument("--source", choices=["auto", "binance", "hyperliquid"], default="auto",
                    help="auto = Binance+Bybit, а при блокуванні Hyperliquid")
    ap.add_argument("--top", type=int, default=40, help="скільки монет з найбільшим обсягом сканувати")
    ap.add_argument("--min-volume", type=float, default=20e6, help="мін. обсяг 24г, USDT")
    ap.add_argument("--balance", type=float, default=1000, help="депозит, USDT")
    ap.add_argument("--risk", type=float, default=1.0, help="ризик на угоду, %% депозиту")
    ap.add_argument("--min-conf", type=float, default=0.2, help="поріг сумарного сигналу")
    ap.add_argument("--out", default="output")
    ap.add_argument("--watch", type=int, default=0, help="повторювати кожні N секунд")
    args = ap.parse_args(argv)

    while True:
        try:
            once(args)
        except Exception as e:  # noqa: BLE001
            print(f"Помилка скану: {e}", file=sys.stderr)
            if not args.watch:
                return 1
        if not args.watch:
            return 0
        time.sleep(args.watch)


if __name__ == "__main__":
    raise SystemExit(main())
