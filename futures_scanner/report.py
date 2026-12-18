"""HTML-дашборд результатів скану (один самодостатній файл)."""
from __future__ import annotations

import html
import time


def _p(x: float) -> str:
    if x >= 1000:
        return f"{x:,.1f}"
    if x >= 1:
        return f"{x:.4f}"
    return f"{x:.6g}"


def _m(x: float) -> str:
    for unit, d in (("B", 1e9), ("M", 1e6), ("K", 1e3)):
        if abs(x) >= d:
            return f"{x/d:.1f}{unit}"
    return f"{x:.0f}"


def _sgn(x, fmt="{:+.2f}%"):
    if x is None:
        return '<span class="mut">—</span>'
    cls = "up" if x > 0 else "dn" if x < 0 else "mut"
    return f'<span class="{cls}">{fmt.format(x)}</span>'


def render(r: dict) -> str:
    e = html.escape
    ts = time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime(r["fetched_at"]))
    demo = "ДЕМО" in r["source"]

    cards = []
    for s in r["setups"]:
        p = s["plan"]
        long_ = s["direction"] == "LONG"
        reasons = "".join(f'<li><b>{e(g["agent"])}</b> · {e(g["reason"])}</li>' for g in s["agree"])
        against = "".join(f'<li class="mut"><b>{e(g["agent"])}</b> проти · {e(g["reason"])}</li>' for g in s["against"])
        cards.append(f"""
<div class="card">
  <div class="row"><span class="sym">{e(s['symbol'])}</span>
    <span class="pill {'long' if long_ else 'short'}">{s['direction']}</span></div>
  <div class="bar"><i style="width:{s['confidence']*100:.0f}%"></i></div>
  <div class="mut small">впевненість {s['confidence']*100:.0f}% · обсяг 24г {_m(s['volume'])} USDT</div>
  <table class="lv">
    <tr><td>Вхід</td><td>{_p(p['entry'])}</td><td>Стоп</td><td class="dn">{_p(p['stop'])}</td></tr>
    <tr><td>TP1 (1R)</td><td class="up">{_p(p['tp1'])}</td><td>TP2 (2R)</td><td class="up">{_p(p['tp2'])}</td></tr>
    <tr><td>Ризик</td><td>${p['risk_usd']:.2f}</td><td>Позиція</td><td>${_m(p['notional'])}</td></tr>
    <tr><td>ATR</td><td>{p['atr_pct']:.2f}%</td><td>Плече*</td><td>x{p['leverage']}</td></tr>
  </table>
  <ul>{reasons}{against}</ul>
</div>""")

    arb_rows = "".join(
        f"<tr><td>{e(a['symbol'])}</td><td>{a['binance']*100:+.4f}%</td><td>{a['bybit']*100:+.4f}%</td>"
        f"<td>{abs(a['spread'])*100:.4f}%</td><td>~{a['apr']:.0f}%</td><td>{e(a['plan'])}</td></tr>"
        for a in r["arbitrage"]
    ) or '<tr><td colspan="6" class="mut">Розбіжностей фандингу понад поріг немає</td></tr>'

    ov_rows = "".join(
        f"<tr><td>{e(o['symbol'])}</td><td>{_p(o['price'])}</td><td>{_sgn(o['change24h'])}</td>"
        f"<td>{_m(o['volume'])}</td><td>{_sgn(o['funding']*100 if o['funding'] is not None else None, '{:+.4f}%')}</td>"
        f"<td>{_sgn(o['oi_change'], '{:+.1f}%')}</td>"
        f"<td>{'—' if o['rsi'] is None else f'{o['rsi']:.0f}'}</td>"
        f"<td>{'—' if o['ls_ratio'] is None else f'{o['ls_ratio']:.2f}'}</td>"
        f"<td>{'▲' if o['trend'] > 0 else '▼' if o['trend'] < 0 else '·'}</td></tr>"
        for o in r["overview"]
    )

    agents = "".join(f'<div class="ag"><b>{e(k)}</b><span>{v} сигн.</span></div>' for k, v in r["agents"].items())
    status = " · ".join(f"{e(k)}: {e(v)}" for k, v in r["status"].items())
    pr = r["params"]

    return f"""<!DOCTYPE html>
<html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Futures Scanner</title>
<style>
:root{{--bg:#0d1117;--pa:#161b22;--bd:#30363d;--tx:#e6edf3;--mu:#8b949e;--up:#3fb950;--dn:#f85149;--ac:#58a6ff}}
*{{box-sizing:border-box}}body{{margin:0;font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;background:var(--bg);color:var(--tx)}}
main{{max-width:1200px;margin:0 auto;padding:20px}}h1{{margin:0 0 4px;font-size:22px}}h2{{font-size:16px;margin:28px 0 10px}}
.mut{{color:var(--mu)}}.small{{font-size:12px}}.up{{color:var(--up)}}.dn{{color:var(--dn)}}
.warn{{background:#3d2a00;border:1px solid #9e6a03;padding:10px 12px;border-radius:8px;margin:12px 0}}
.agents{{display:flex;gap:8px;flex-wrap:wrap}}.ag{{background:var(--pa);border:1px solid var(--bd);border-radius:8px;padding:8px 12px;display:flex;gap:10px}}
.ag span{{color:var(--mu)}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:12px}}
.card{{background:var(--pa);border:1px solid var(--bd);border-radius:10px;padding:14px}}
.row{{display:flex;justify-content:space-between;align-items:center}}.sym{{font-weight:700;font-size:17px}}
.pill{{padding:2px 10px;border-radius:99px;font-weight:700;font-size:12px}}.long{{background:#12361d;color:var(--up)}}.short{{background:#3c1618;color:var(--dn)}}
.bar{{height:6px;background:#21262d;border-radius:3px;margin:10px 0 4px;overflow:hidden}}.bar i{{display:block;height:100%;background:var(--ac)}}
table{{width:100%;border-collapse:collapse}}.lv td{{padding:3px 4px;font-variant-numeric:tabular-nums}}.lv td:nth-child(odd){{color:var(--mu)}}
ul{{margin:8px 0 0;padding-left:18px;font-size:13px}}
.tbl{{background:var(--pa);border:1px solid var(--bd);border-radius:10px;overflow:auto}}
.tbl th,.tbl td{{padding:7px 10px;text-align:left;border-bottom:1px solid var(--bd);white-space:nowrap;font-variant-numeric:tabular-nums}}
.tbl th{{color:var(--mu);font-weight:600;position:sticky;top:0;background:var(--pa)}}
</style></head><body><main>
<h1>Сканер ф'ючерсів · аналітика агентів</h1>
<div class="mut">Джерело: <b>{e(r['source'])}</b> · {ts} · монет: {pr['symbols']} · депозит ${pr['balance']:,.0f}, ризик {pr['risk_pct']}%/угоду</div>
<div class="mut small">Статус джерел: {status}</div>
{'<div class="warn"><b>Демо-режим.</b> Дані синтетичні — це перевірка логіки агентів, а не торгові ідеї.</div>' if demo else ''}
<div class="warn">Не фінансова порада. Сигнали — це фільтр для твого власного аналізу. Ф'ючерси з плечем можуть обнулити депозит; стоп обов'язковий.</div>

<h2>Агенти</h2><div class="agents">{agents}</div>

<h2>Найкращі сетапи ({len(r['setups'])})</h2>
<div class="grid">{''.join(cards) or '<div class="mut">Зараз немає сетапів, де погодились би ≥2 агенти.</div>'}</div>
<div class="mut small" style="margin-top:6px">* Плече — якщо на угоду виділяти не більше 20% депозиту як маржу. Розмір позиції рахується від ризику до стопу.</div>

<h2>Арбітраж фандингу Binance ↔ Bybit</h2>
<div class="tbl"><table><tr><th>Монета</th><th>Binance</th><th>Bybit</th><th>Спред/8г</th><th>APR (брутто)</th><th>План</th></tr>{arb_rows}</table></div>

<h2>Огляд ринку</h2>
<div class="tbl"><table><tr><th>Монета</th><th>Ціна</th><th>24г</th><th>Обсяг</th><th>Фандинг</th><th>OI 24г</th><th>RSI 1г</th><th>L/S</th><th>Тренд</th></tr>{ov_rows}</table></div>
</main></body></html>"""
