"""Головний аналітик: збирає думки агентів, зважує, відбирає сетапи."""
from __future__ import annotations

from dataclasses import asdict

from .agents import SIGNAL_AGENTS, WEIGHTS, FundingAgent, RiskAgent, Signal
from .data import MarketData
from .indicators import ema, pct, rsi


def run_scan(md: MarketData, balance: float = 1000, risk_pct: float = 1.0, min_conf: float = 0.2) -> dict:
    risk = RiskAgent(balance, risk_pct)
    funding_agent = next(a for a in SIGNAL_AGENTS if isinstance(a, FundingAgent))
    setups, arbs, overview = [], [], []
    agent_hits = {a.name: 0 for a in SIGNAL_AGENTS}

    for s in md.snapshots:
        sigs: list[Signal] = []
        for agent in SIGNAL_AGENTS:
            sig = agent.analyze(s)
            if sig:
                sigs.append(sig)
                agent_hits[agent.name] += 1
        arb = funding_agent.arbitrage(s)
        if arb:
            arbs.append(arb)

        closes = [k[3] for k in s.klines]
        overview.append({
            "symbol": s.symbol, "price": s.price, "change24h": s.change24h, "volume": s.quote_volume,
            "funding": s.funding, "oi_change": pct(s.oi_hist[0], s.oi_hist[-1]) if len(s.oi_hist) > 1 else None,
            "rsi": rsi(closes) if closes else None, "ls_ratio": s.ls_ratio,
            "trend": (1 if ema(closes, 20)[-1] > ema(closes, 50)[-1] else -1) if len(closes) > 50 else 0,
        })

        net = sum(WEIGHTS[g.agent] * g.direction * g.score for g in sigs)
        direction = 1 if net > 0 else -1
        agree = [g for g in sigs if g.direction == direction]
        against = [g for g in sigs if g.direction == -direction]
        # потрібна згода щонайменше двох агентів і достатня сумарна впевненість
        if len(agree) < 2 or abs(net) < min_conf or not s.klines:
            continue
        setups.append({
            "symbol": s.symbol,
            "direction": "LONG" if direction > 0 else "SHORT",
            "confidence": round(min(1.0, abs(net) / 0.6), 3),
            "agree": [asdict(g) for g in agree],
            "against": [asdict(g) for g in against],
            "plan": risk.plan(s, direction),
            "volume": s.quote_volume,
        })

    setups.sort(key=lambda x: x["confidence"], reverse=True)
    arbs.sort(key=lambda x: abs(x["spread"]), reverse=True)
    overview.sort(key=lambda x: x["volume"], reverse=True)
    return {
        "source": md.source, "fetched_at": md.fetched_at, "status": md.status,
        "params": {"balance": balance, "risk_pct": risk_pct, "min_conf": min_conf, "symbols": len(md.snapshots)},
        "agents": agent_hits, "setups": setups, "arbitrage": arbs, "overview": overview,
    }
