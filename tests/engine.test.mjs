// Тести рушія: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

globalThis.ENGINE_STORE = { getItem: () => null, setItem: () => {} };
vm.runInThisContext(fs.readFileSync(new URL('../docs/engine.js', import.meta.url), 'utf8'));
const E = globalThis.Engine;
const now = Date.now();

test('скальп-збитки не блокують основні угоди', () => {
  const trades = Array.from({ length: 12 }, (_, i) => ({ status: 'closed', closedAt: now - i * 6e5, kind: 'scalp', d: 1, regime: 0, agents: ['Скальп-пробій'], R: -1 }));
  const L = E.learn({ trades, fc: [] });
  assert.ok(L.blocked.includes('kind:scalp'));
  assert.ok(!L.blocked.includes('dir:1'));
  assert.equal(L.minConf, 0.35);
});

test('прибутковий агент отримує більшу вагу, збитковий — меншу', () => {
  const trades = Array.from({ length: 20 }, (_, i) => ({ status: 'closed', closedAt: now - i * 36e5, kind: 'setup', d: 1, regime: 1,
    agents: i % 2 ? ['Фінансування'] : ['Сентимент'], R: i % 2 ? 1 : -1 }));
  const L = E.learn({ trades, fc: [] });
  assert.ok(L.mult['Фінансування'] > 1 && L.mult['Сентимент'] < 1);
});

test('старі угоди (>14 днів) не впливають на навчання', () => {
  const trades = Array.from({ length: 12 }, () => ({ status: 'closed', closedAt: now - 20 * 864e5, kind: 'setup', d: -1, regime: 1, agents: [], R: -1 }));
  assert.deepEqual(E.learn({ trades, fc: [] }).blocked, []);
});

test('сигнал скальпу: пробій 30-хв діапазону з обсягом', () => {
  const kl = Array.from({ length: 80 }, (_, i) => [100, 100.2, 99.8, 100 + (i % 2 ? .05 : -.05), 10, i * 6e4]);
  kl.push([100, 101.2, 99.95, 101.15, 100, 80 * 6e4]); // сильна свічка вгору з обсягом ×10
  const s = E.scalpSignal(kl, { bid: 60, ask: 40 });
  assert.equal(s?.d, 1); assert.equal(s.pattern, 'пробій');
  assert.equal(E.scalpSignal(kl, { bid: 30, ask: 70 }), null, 'стакан проти — не входимо');
});

test('стоп скальпу не менше 0.5% ціни', () => {
  const p = E.scalpPlan({ d: 1, pattern: 'пробій', A: 0.01, k: [100, 100, 100, 100] }, 100);
  assert.ok(Math.abs(p.e - p.stop) / p.e >= 0.005 - 1e-9);
});
