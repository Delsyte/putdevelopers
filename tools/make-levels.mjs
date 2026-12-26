// Writes levels 1-50 to public/data/levels.json: 1-5 are hand-made tutorials,
// 6-50 come from the same generator the app uses for level 51 and beyond.
import { writeFileSync } from 'node:fs';
import { fromLevel, toLevel } from '../dist/js/core/board.js';
import { buildLevel } from '../dist/js/core/difficulty.js';
import { solve } from '../dist/js/core/solver.js';

const shape = (rows) => rows;
const block = (id, color, x, y, cells, extra = {}) => ({ id, color, x, y, cells, ice: 0, ...extra });
const gate = (side, at, len, color) => ({ side, at, len, color });
const H2 = shape([[0, 0], [1, 0]]), H3 = [[0, 0], [1, 0], [2, 0]], H4 = [[0, 0], [1, 0], [2, 0], [3, 0]], V2 = [[0, 0], [0, 1]], SQ = [[0, 0], [1, 0], [0, 1], [1, 1]];
const level = (id, w, h, blocks, gates, walls = []) => ({ id, time: 90 + id * 10, w, h, walls, blocks, gates });

const tutorials = [
  level(1, 5, 5, [block('a', 'red', 2, 2, H2)], [gate('left', 1, 3, 'red')]),
  level(2, 5, 6, [block('a', 'red', 1, 1, V2), block('b', 'blue', 2, 4, H2)],
    [gate('right', 0, 3, 'red'), gate('top', 2, 2, 'blue')]),
  level(3, 5, 5, [block('a', 'red', 1, 1, H2), block('b', 'blue', 0, 2, H4)],
    [gate('bottom', 1, 2, 'red'), gate('right', 1, 2, 'blue')]),
  level(4, 6, 6, [block('a', 'green', 3, 2, V2, { axis: 'h' }), block('b', 'yellow', 1, 4, H2, { axis: 'v' })],
    [gate('left', 2, 2, 'green'), gate('top', 1, 2, 'yellow')], [5, 30]),
  level(5, 6, 6, [block('a', 'purple', 2, 2, SQ, { ice: 2 }), block('b', 'red', 0, 4, H3), block('c', 'cyan', 4, 0, V2)],
    [gate('top', 2, 2, 'purple'), gate('right', 3, 3, 'red'), gate('bottom', 2, 3, 'cyan')], [0, 35]),
];

const levels = [];
for (const l of tutorials) {
  if (!solve(fromLevel(l), 20000)) throw new Error('Tutorial ' + l.id + ' is not solvable');
  levels.push(l);
}
for (let id = 6; id <= 50; id++) {
  const { state, time, solution } = buildLevel(id, 8);
  levels.push(toLevel(state, id, time));
  console.log(`level ${id}: ${state.w}x${state.h} ${state.blocks.length} blocks, ${solution.setup} setup moves, ${time}s`);
}
writeFileSync(new URL('../public/data/levels.json', import.meta.url), '[\n' + levels.map(l => JSON.stringify(l)).join(',\n') + '\n]\n');
