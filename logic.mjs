export function edges(points) {
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([a, b]) => {
    const uv = points.map(([x, y, z]) => [x - a * y, z - b * y]);
    return uv.map(([u, v]) =>
      uv.flatMap(([s, t], i) =>
        Math.abs(u - s) + Math.abs(v - t) === 1 ? [i] : [],
      ),
    );
  });
}
export function solve(
  { p, k },
  start = 0,
  view = 0,
  mask = 0,
  rotOnly = false,
) {
  const e = edges(p),
    q = [[start, view, mask, []]],
    seen = new Set();
  while (q.length) {
    const [i, r, m, path] = q.shift(),
      key = [i, r, m].join();
    if (seen.has(key)) continue;
    seen.add(key);
    if (i === p.length - 1 && m === (1 << k.length) - 1) return path;
    for (let d of [-1, 1])
      q.push([i, (r + d + 4) % 4, m, [...path, d < 0 ? "L" : "R"]]);
    for (let j of e[r][i]) {
      const n = k.indexOf(j);
      q[rotOnly ? "unshift" : "push"]([
        j,
        r,
        n < 0 ? m : m | (1 << n),
        rotOnly ? path : [...path, j],
      ]);
    }
  }
}
