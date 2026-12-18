from futures_scanner.agents import FundingAgent, RiskAgent
from futures_scanner.aggregator import run_scan
from futures_scanner.data import Snapshot, fetch_demo
from futures_scanner.indicators import atr, ema, rsi
from futures_scanner.report import render


def test_ema_constant():
    assert ema([5.0] * 10, 3)[-1] == 5.0


def test_rsi_extremes():
    assert rsi([float(i) for i in range(30)]) == 100.0
    assert rsi([float(30 - i) for i in range(30)]) < 1


def test_atr_simple():
    assert atr([2, 2, 2], [1, 1, 1], [1.5, 1.5, 1.5], 2) == 1.0


def snap(**kw):
    base = dict(symbol="XUSDT", price=100, change24h=0, quote_volume=1e8, funding=0.0)
    base.update(kw)
    return Snapshot(**base)


def test_funding_contrarian():
    assert FundingAgent().analyze(snap(funding=0.001)).direction == -1
    assert FundingAgent().analyze(snap(funding=-0.001)).direction == 1
    assert FundingAgent().analyze(snap(funding=0.0001)) is None


def test_funding_arbitrage_direction():
    a = FundingAgent().arbitrage(snap(funding=0.001, funding_bybit=0.0001))
    assert "ШОРТ на Binance" in a["plan"]


def test_risk_sizing():
    kl = [(100, 101, 99, 100, 1)] * 30
    p = RiskAgent(balance=1000, risk_pct=1).plan(snap(klines=kl), 1)
    assert p["stop"] < p["entry"] < p["tp1"] < p["tp2"]
    # втрата на стопі = 1% депозиту
    assert abs(p["qty"] * (p["entry"] - p["stop"]) - 10) < 1e-6


def test_demo_scan_end_to_end():
    r = run_scan(fetch_demo())
    assert r["overview"] and "Сканер" in render(r)
    for s in r["setups"]:
        assert len(s["agree"]) >= 2
