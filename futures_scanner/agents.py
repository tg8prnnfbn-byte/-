"""Агенти-аналітики. Кожен дивиться на ринок під своїм кутом і видає сигнали.

direction: +1 = лонг, -1 = шорт, 0 = нейтрально / арбітраж
score: 0..1 — сила сигналу саме цього агента
"""
from __future__ import annotations

from dataclasses import dataclass

from .data import Snapshot
from .indicators import atr, ema, pct, rsi


@dataclass
class Signal:
    agent: str
    symbol: str
    direction: int
    score: float
    reason: str


def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


class MomentumAgent:
    """Тренд (EMA20/50), пробій 24-год діапазону, сплеск обсягу, RSI-фільтр."""
    name = "Моментум"

    def analyze(self, s: Snapshot) -> Signal | None:
        if len(s.klines) < 60:
            return None
        h = [k[1] for k in s.klines]
        l = [k[2] for k in s.klines]
        c = [k[3] for k in s.klines]
        v = [k[4] for k in s.klines]
        e20, e50 = ema(c, 20)[-1], ema(c, 50)[-1]
        r = rsi(c)
        hi24, lo24 = max(h[-25:-1]), min(l[-25:-1])
        avg_v = sum(v[-25:-1]) / 24 or 1
        vol_x = v[-1] / avg_v

        trend = 1 if (e20 > e50 and c[-1] > e20) else -1 if (e20 < e50 and c[-1] < e20) else 0
        breakout = 1 if c[-1] > hi24 else -1 if c[-1] < lo24 else 0
        direction = breakout or trend
        if direction == 0:
            return None

        score = 0.35 * (trend == direction) + 0.35 * (breakout == direction) + 0.2 * clamp((vol_x - 1) / 2)
        parts = [f"EMA20 {'>' if e20 > e50 else '<'} EMA50", f"RSI {r:.0f}"]
        if breakout:
            parts.append("пробій 24г " + ("максимуму" if breakout > 0 else "мінімуму"))
        if vol_x > 1.5:
            parts.append(f"обсяг ×{vol_x:.1f}")
        # перекупленість/перепроданість зменшує впевненість
        if (direction > 0 and r > 75) or (direction < 0 and r < 25):
            score *= 0.5
            parts.append("ризик розвороту (RSI екстремум)")
        else:
            score += 0.1
        return Signal(self.name, s.symbol, direction, clamp(score), ", ".join(parts))


class OpenInterestAgent:
    """Відкритий інтерес vs ціна: чи заходять нові гроші в рух."""
    name = "Відкритий інтерес"

    def analyze(self, s: Snapshot) -> Signal | None:
        if len(s.oi_hist) < 2 or len(s.klines) < 25:
            return None
        oi_ch = pct(s.oi_hist[0], s.oi_hist[-1])
        px_ch = pct(s.klines[-25][3], s.klines[-1][3])
        if abs(oi_ch) < 3 or abs(px_ch) < 1:
            return None
        strength = clamp(abs(oi_ch) / 20) * 0.6 + clamp(abs(px_ch) / 10) * 0.4
        if oi_ch > 0 and px_ch > 0:
            return Signal(self.name, s.symbol, 1, strength, f"OI +{oi_ch:.1f}% і ціна +{px_ch:.1f}%: нові лонги підтверджують ріст")
        if oi_ch > 0 and px_ch < 0:
            return Signal(self.name, s.symbol, -1, strength, f"OI +{oi_ch:.1f}% і ціна {px_ch:.1f}%: набираються шорти")
        if oi_ch < 0 and px_ch > 0:
            return Signal(self.name, s.symbol, 1, strength * 0.4, f"OI {oi_ch:.1f}%, ціна +{px_ch:.1f}%: шорти закриваються, ріст без нових грошей (слабкий сигнал)")
        return Signal(self.name, s.symbol, -1, strength * 0.4, f"OI {oi_ch:.1f}%, ціна {px_ch:.1f}%: лонги виходять, тиск продажу (слабкий сигнал)")


class FundingAgent:
    """Екстремальне фінансування = натовп в одну сторону → контртрендовий сигнал."""
    name = "Фінансування"
    threshold = 0.0005  # 0.05% за 8 год

    def analyze(self, s: Snapshot) -> Signal | None:
        f = s.funding
        if f is None or abs(f) < self.threshold:
            return None
        score = clamp(abs(f) / 0.002)
        if f > 0:
            return Signal(self.name, s.symbol, -1, score, f"фандинг {f*100:+.3f}%/8г: лонги переплачують, натовп у лонгах")
        return Signal(self.name, s.symbol, 1, score, f"фандинг {f*100:+.3f}%/8г: шорти платять, можливий шорт-сквіз")

    def arbitrage(self, s: Snapshot, min_spread: float = 0.0003) -> dict | None:
        """Різниця фандингу між біржами: лонг там, де платять, шорт там, де отримують."""
        if s.funding is None or s.funding_bybit is None:
            return None
        spread = s.funding - s.funding_bybit
        if abs(spread) < min_spread:
            return None
        long_on, short_on = ("Bybit", "Binance") if spread > 0 else ("Binance", "Bybit")
        return {
            "symbol": s.symbol,
            "binance": s.funding,
            "bybit": s.funding_bybit,
            "spread": spread,
            "apr": abs(spread) * 3 * 365 * 100,  # 3 виплати на добу, грубо, без комісій
            "plan": f"ЛОНГ на {long_on}, ШОРТ на {short_on} (дельта-нейтрально)",
        }


class SentimentAgent:
    """Співвідношення лонг/шорт акаунтів — контртрендовий фільтр натовпу."""
    name = "Сентимент"

    def analyze(self, s: Snapshot) -> Signal | None:
        r = s.ls_ratio
        if r is None:
            return None
        if r > 2.5:
            return Signal(self.name, s.symbol, -1, clamp((r - 2.5) / 2 + 0.3), f"L/S {r:.2f}: роздріб масово в лонгах")
        if r < 0.8:
            return Signal(self.name, s.symbol, 1, clamp((0.8 - r) / 0.5 + 0.3), f"L/S {r:.2f}: роздріб масово в шортах")
        return None


class RiskAgent:
    """Рівні входу/стопу/тейку через ATR і розмір позиції від ризику на угоду."""
    name = "Ризик-менеджер"

    def __init__(self, balance: float, risk_pct: float, atr_stop: float = 1.5, rr: float = 2.0):
        self.balance, self.risk_pct, self.atr_stop, self.rr = balance, risk_pct, atr_stop, rr

    def plan(self, s: Snapshot, direction: int) -> dict:
        h = [k[1] for k in s.klines]
        l = [k[2] for k in s.klines]
        c = [k[3] for k in s.klines]
        a = atr(h, l, c) or s.price * 0.01
        entry = c[-1] if c else s.price
        stop = entry - direction * self.atr_stop * a
        tp1 = entry + direction * self.atr_stop * a * 1.0
        tp2 = entry + direction * self.atr_stop * a * self.rr
        risk_usd = self.balance * self.risk_pct / 100
        qty = risk_usd / abs(entry - stop) if entry != stop else 0
        notional = qty * entry
        return {
            "entry": entry, "stop": stop, "tp1": tp1, "tp2": tp2, "atr_pct": a / entry * 100,
            "risk_usd": risk_usd, "qty": qty, "notional": notional,
            # плече, якщо під угоду виділити не більше 20% депозиту як маржу
            "leverage": max(1, round(notional / (self.balance * 0.2), 1)),
        }


SIGNAL_AGENTS = [MomentumAgent(), OpenInterestAgent(), FundingAgent(), SentimentAgent()]
WEIGHTS = {"Моментум": 0.35, "Відкритий інтерес": 0.25, "Фінансування": 0.25, "Сентимент": 0.15}
