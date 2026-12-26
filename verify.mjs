import { solve, edges } from "./logic.mjs";
import levels from "./levels.mjs";
import assert from "node:assert/strict";
assert.equal(levels.length, 12);
for (const [i, l] of levels.entries()) {
  const path = solve(l),
    turns = solve(l, 0, 0, 0, true);
  assert(turns?.length > 0);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      assert.equal(
        new Set(l.p.map(([x, y, z]) => [x - a * y, z - b * y].join())).size,
        l.p.length,
      );
  let r = 0,
    pos = 0,
    keys = new Set(l.k);
  for (const j of path) {
    if (typeof j === "string") r = (r + (j === "L" ? 3 : 1)) % 4;
    else {
      assert(edges(l.p)[r][pos].includes(j));
      keys.delete(j);
      pos = j;
    }
  }
  assert.equal(keys.size, 0);
  assert.equal(pos, l.p.length - 1);
  console.log(i + 1, path.length, turns.length);
}
