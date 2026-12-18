// Серверний демо-бот: один цикл. Запускається GitHub Actions кожні 15 хв.
// Стан (угоди, журнал, навчання, прогнози) читається і записується у JSON-файл.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const file = process.argv[2] || 'state/state.json';
let S = {};
try { S = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { console.log('Стан не знайдено — старт з нуля'); }
globalThis.ENGINE_STORE = {
  getItem: k => (S[k] == null ? null : JSON.stringify(S[k])),
  setItem: (k, v) => { S[k] = JSON.parse(v); },
};
vm.runInThisContext(fs.readFileSync(new URL('../docs/engine.js', import.meta.url), 'utf8'), { filename: 'engine.js' });
const E = globalThis.Engine;
E.setHooks(n => console.log(`  [${n.author}] ${n.text}`), () => {});

const J = E.getJ();
if (!J.log) J.log = [];
const { data, R, view } = await E.runCycle({ bal: 1000, risk: 1, top: 30, src: 'auto' });
const open = J.trades.filter(t => t.status === 'open').length, closed = J.trades.filter(t => t.status === 'closed');
console.log(`${data.source}: ${data.snaps.length} монет, ${R.setups.length} сетапів | погляд: ${view.text}`);
console.log(`угод відкрито ${open}, закрито ${closed.length}, P&L $${closed.reduce((a, t) => a + t.pnl, 0).toFixed(2)}`);

fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(S));
