// Every shipped level and a long run of endless levels must be solvable.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fromLevel } from '../dist/js/core/board.js';
import { buildLevel } from '../dist/js/core/difficulty.js';
import { solve } from '../dist/js/core/solver.js';

function check(state, name) {
  const r = solve(state, 3000);
  assert.ok(r, `${name} is not solvable`);
  for (const b of state.blocks) if (b.bomb) assert.ok(r.gone[b.id] <= b.bomb, `${name}: bomb on ${b.id} is too short`);
}

const levels = JSON.parse(readFileSync('public/data/levels.json', 'utf8'));
assert.equal(levels.length, 50);
for (const l of levels) check(fromLevel(l), 'level ' + l.id);
console.log('✓ 50 shipped levels solvable');

for (let n = 51; n <= 200; n++) check(buildLevel(n).state, 'endless level ' + n);
console.log('✓ endless levels 51-200 solvable');
