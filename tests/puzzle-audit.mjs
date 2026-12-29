// Heistle puzzle audit. Run with: node tests/puzzle-audit.mjs
// Loads the puzzle generator straight out of index.html (between the
// "// GEN-START" and "// GEN-END" markers) and checks a sample of daily and
// practice heists. Exits with code 1 if any check fails.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const a = html.indexOf('// GEN-START'), b = html.indexOf('// GEN-END');
if (a < 0 || b < 0) { console.error('GEN-START / GEN-END markers not found in index.html'); process.exit(1); }
const G = new Function(html.slice(a, b) + '\nreturn {generateLevel, PERMS, N, CREW, WARMUPS};')();

const DOW = [2, 0, 0, 1, 1, 1, 2];           // Sun..Sat -> 0 Easy, 1 Medium, 2 Hard (must match index.html)
const DAYS = +(process.argv[2] || 60);       // how many daily heists to check, starting today
const PRACTICE = +(process.argv[3] || 30);   // practice heists per difficulty
const problems = [];
let count = 0;

function audit(seed, d) {
  const p = G.generateLevel(seed, d); count++;
  const fail = (what) => problems.push(`${seed} (${['Easy', 'Medium', 'Hard'][d]}): ${what}`);
  // 1. every demand is true in the answer
  for (const r of p.rules) if (!r.f(p.sol)) fail(`demand is false in the answer: "${r.txt}"`);
  // 2. exactly one arrangement meets every demand
  const sols = G.PERMS.filter(q => p.rules.every(r => r.f(q)));
  if (sols.length !== 1) fail(`${sols.length} valid answers`);
  // 3. every demand is needed
  p.rules.forEach((r, i) => {
    let c = 0;
    for (const q of G.PERMS) {
      if (p.rules.every((x, j) => j === i || x.f(q)) && ++c > 1) break;
    }
    if (c < 2) fail(`demand does nothing: ${G.CREW[r.o].name} "${r.txt}"`);
  });
  // 4. the hint solver reaches the answer by reasoning
  const end = p.path[p.path.length - 1].dom;
  if (!end.every((m, i) => m === 1 << p.sol[i])) fail('hint solver does not reach the answer');
  // 5. Easy and Medium never need an "imagine if" step
  if (d < 2 && p.stats.tries > 0) fail(`${p.stats.tries} "imagine if" steps on a ${['Easy', 'Medium'][d]} puzzle`);
  // 6. readability: at most 4 demands per crew member, never the same kind 3 times
  G.CREW.forEach((_, c) => {
    const rs = p.rules.filter(r => r.o === c), k = {};
    if (rs.length > 4) fail(`${G.CREW[c].name} has ${rs.length} demands`);
    rs.forEach(r => { k[r.k] = (k[r.k] || 0) + 1; });
    if (Object.values(k).some(v => v >= 3)) fail(`${G.CREW[c].name} has the same kind of demand 3 times`);
  });
}

const t0 = Date.now();
const today = new Date();
for (let i = 0; i < DAYS; i++) {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
  audit(`heistle-${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`, DOW[day.getDay()]);
}
for (const d of [0, 1, 2]) for (let i = 0; i < PRACTICE; i++) audit(`audit-${d}-${i}`, d);

// Warm-ups are hand-made: each needs exactly one answer, and it must be the listed one.
G.WARMUPS.forEach((w, i) => {
  const rooms = w.rooms.map((_, r) => r), found = [];
  (function place(k, p) {
    if (k === w.crew.length) { if (w.rules.every(r => r.f(p))) found.push({ ...p }); return; }
    for (const r of rooms) if (!Object.values(p).includes(r)) place(k + 1, { ...p, [w.crew[k]]: r });
  })(0, {});
  if (found.length !== 1 || w.crew.some(c => found[0][c] !== w.sol[c])) problems.push(`warm-up ${i + 1}: ${found.length} valid answers or wrong listed answer`);
});

console.log(`Checked ${count} heists in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
if (problems.length) {
  console.log(`${problems.length} problem(s):`);
  problems.slice(0, 30).forEach(p => console.log('  - ' + p));
  process.exit(1);
}
console.log('All checks passed.');
