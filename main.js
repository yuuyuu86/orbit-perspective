import {
  Vector3,
  OrthographicCamera,
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  Scene,
} from "three";
import levels from "./levels.mjs";
import { edges, solve } from "./logic.mjs";
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  c = canvas.getContext("2d"),
  modal = $("dialog");
const icons = {
  sound: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5",
  help: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0 M9 9a3 3 0 1 1 4 2.8q-1 .5-1 2 M12 17v.1",
  menu: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  undo: "M4 10h10a6 6 0 0 1 0 12h-3 M9 5l-5 5 5 5",
  reset: "M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h6",
  left: "M8 5l-5 5 5 4 M4 10C22 4 29 19 11 19",
  right: "M16 5l5 5-5 4 M20 10C2 4-5 19 13 19",
  close: "M6 6l12 12M18 6 6 18",
};
function icon(id, name = id) {
  $("#" + id).innerHTML =
    '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[name] +
    '"/></svg>';
}
for (let id in icons) if (id != "mute") icon(id);
const names =
  "視差の庭 空中回廊 裏側の道 琥珀の鍵 迷い階段 反転する橋 双子の星 分岐点 光の迷宮 三つの軌道 無限回廊 最後の視点".split(
    " ",
  );
const pad = (n) => String(n).padStart(2, "0"),
  pi = Math.PI;
let level,
  P,
  K,
  E,
  pos,
  r,
  m,
  history,
  angle,
  busy = false,
  enabled = true,
  ctx,
  targets = [],
  solved = JSON.parse(localStorage.orbitDone || "[]");
function beep(f) {
  if (!enabled || !window.AudioContext) return;
  ctx ??= new AudioContext();
  let o = ctx.createOscillator(),
    g = ctx.createGain();
  o.frequency.value = f;
  o.connect(g).connect(ctx.destination);
  g.gain.value = 0.07;
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
  o.start();
  o.stop(ctx.currentTime + 0.33);
}
$("#sound").onclick = () => {
  enabled = !enabled;
  icon("sound", enabled ? "sound" : "mute");
  beep(550);
};
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200),
  world = new Scene(),
  box = new BoxGeometry(0.983, 1, 0.983),
  mat = new MeshBasicMaterial();
function load(n) {
  modal.close();
  level = n;
  localStorage.orbitStage = n;
  ({ p: P, k: K } = levels[n]);
  E = edges(P);
  pos = r = m = angle = 0;
  history = [];
  world.clear();
  P.forEach(([x, y, z], i) => {
    let mesh = new Mesh(box, mat),
      h = n
        ? 0.56
        : [1.65, 1.32, 2.32, 1.75, 1.2, 0.76, 1.48, 0.99, 0.72, 1.27, 1.86][i];
    mesh.scale.y = h;
    mesh.position.set(x, y - h / 2, z);
    world.add(mesh);
  });
  world.updateMatrixWorld();
  $("#stage").innerHTML = "STAGE " + pad(n + 1) + " <span>/ 12</span>";
  $("h1").textContent = names[n];
  update();
}
function update() {
  $("#dots").innerHTML = [0, 1, 2, 3]
    .map((j) => '<i class="' + (j === r ? "on" : "") + '"></i>')
    .join("");
  $("b").textContent = pad(history.length);
  $("#undo").disabled = !history.length;
  $("#keys").textContent = K.length
    ? "◆ " + K.filter((_, i) => (m >> i) & 1).length + " / " + K.length
    : "";
  $("#tip").textContent = E[r][pos].length
    ? K.length
      ? "金の結晶をすべて集めて、ゴールへ"
      : "青い点をタップして移動　·　左右に回転して道をつなぐ"
    : "左右に回転して、道をつなげよう";
  draw();
}
let W, H, S, ox, oy;
function project(v) {
  v.project(camera);
  return [ox + S * v.x, oy - S * v.y];
}
function path(a, fill, stroke, width = 1) {
  c.beginPath();
  a.forEach(([x, y]) => c.lineTo(x, y));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function disk(x, y, r, color, h = 1) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, r * h, 0, 0, pi * 2);
  c.fill();
}
function grad(y, d, a, b) {
  let g = c.createLinearGradient(0, y, 0, y + d);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
function draw(t = 1, prev = pos) {
  const a = pi / 4 + (angle * pi) / 2;
  camera.position.set(30 * Math.sin(a), 30 / Math.SQRT2, 30 * Math.cos(a));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  S = 1;
  ox = oy = 0;
  let faces = [],
    xs = [],
    ys = [];
  for (let [i, mesh] of world.children.entries()) {
    let v = box.attributes.position;
    for (let f of [0, 1, 2, 4, 5]) {
      let norm = new Vector3().fromBufferAttribute(
        box.attributes.normal,
        4 * f,
      );
      if (norm.dot(camera.position) < 0.001) continue;
      let vs = [0, 1, 3, 2].map((j) =>
        new Vector3()
          .fromBufferAttribute(v, 4 * f + j)
          .applyMatrix4(mesh.matrixWorld),
      );
      let pts = vs.map((v) => project(v.clone()));
      pts.forEach(([x, y]) => {
        xs.push(x);
        ys.push(y);
      });
      faces.push({
        i,
        pts,
        top: f === 2,
        light: norm.dot(new Vector3(Math.cos(a), 0, -Math.sin(a))) < 0,
      });
    }
  }
  let x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys) - 0.88,
    y1 = Math.max(...ys);
  let top = H < 561 ? H * 0.16 : W < 681 ? H * 0.255 : H * 0.195,
    bottom = H - (H < 561 ? 72 : H * 0.1 + 80);
  S = Math.min((W * 0.85) / (x1 - x0), (bottom - top) / (y1 - y0), W * 0.128);
  ox = W / 2 - (S * (x0 + x1)) / 2;
  oy = (top + bottom - S * (y0 + y1)) / 2;
  c.clearRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, bottom - 3);
  c.scale(1, 0.12);
  let shadow = c.createRadialGradient(0, 0, 0, 0, 0, S * 3);
  shadow.addColorStop(0, "#5578cb40");
  shadow.addColorStop(1, "#6586d000");
  disk(0, 0, S * 3, shadow);
  c.restore();
  if (!level)
    for (let [u, v, size] of [
      [-0.39, 0.25, 0.12],
      [0.4, 0.63, 0.16],
      [0.28, 0.92, 0.08],
      [-0.24, 0.02, 0.065],
      [-0.43, 0.72, 0.09],
      [0.46, 0.32, 0.06],
    ]) {
      let x = W / 2 + u * Math.min(W, S * 11),
        y = top + v * (bottom - top),
        s = S * size;
      path(
        [
          [x - s, y],
          [x, y - s * 0.56],
          [x + s, y],
          [x, y + s * 0.56],
        ],
        "#fefeff",
      );
      path(
        [
          [x - s, y],
          [x, y + s * 0.56],
          [x, y + 1.68 * s],
          [x - s, y + s * 1.12],
        ],
        "#bdcff8",
      );
      path(
        [
          [x + s, y],
          [x, y + s * 0.56],
          [x, y + 1.68 * s],
          [x + s, y + s * 1.12],
        ],
        "#91adf4",
      );
    }
  const depth = P.map((p) => new Vector3(...p).dot(camera.position));
  faces.sort((a, b) => a.top - b.top || depth[a.i] - depth[b.i]);
  targets = P.map((p) => project(new Vector3(...p)));
  for (let { pts, i, top, light } of faces) {
    let poly = pts.map(([x, y]) => [ox + x * S, oy + y * S]),
      [x, y] = targets[i];
    let color = top
      ? grad(y - S * 0.4, S, "#fff", "#eaf1ff")
      : light
        ? grad(y, S * 1.7, "#d4e3ff", "#a7c2f8")
        : grad(y, S * 1.7, "#90acf1", "#668be1");
    path(poly, color, top ? "#c3d5fc" : "#ffffff40", 1);
  }
  let [gx, gy] = targets.at(-1);
  for (let [d, col] of [
    [0.36, "#b4cbff"],
    [0.32, "#245aff"],
    [0.24, "white"],
    [0.18, "#c9ddff"],
  ])
    disk(gx, gy, S * d, col, 0.577);
  for (let j of E[r][pos]) {
    let [x, y] = targets[j];
    disk(x, y, S * 0.127, "#c6d9ff", 0.577);
    disk(x, y, S * 0.079, "#326cff", 0.577);
  }
  function diamond(x, y, col) {
    let d = S * 0.156;
    y -= S * 0.48;
    path(
      [
        [x, y - d * 1.46],
        [x + d, y],
        [x, y + d * 1.46],
        [x - d, y],
      ],
      col,
      "white",
      1.5,
    );
    path(
      [
        [x, y - d * 1.3],
        [x + d * 0.85, y],
        [x, y + d * 1.3],
      ],
      "#0002",
    );
    path(
      [
        [x, y - d * 1.3],
        [x - d * 0.85, y],
        [x, y + d * 0.18],
      ],
      "#fff6",
    );
  }
  diamond(gx, gy, "#275aff");
  K.forEach((j, k) => {
    if (!((m >> k) & 1)) diamond(...targets[j], "#ffae00");
  });
  let [x, y] = targets[pos].map((v, i) => v * t + targets[prev][i] * (1 - t));
  let d = S * 0.3;
  c.save();
  c.shadowBlur = d * 0.36;
  c.shadowColor = "#193cbe";
  disk(x, y, d * 0.86, "#345aca80", 0.45);
  c.restore();
  y -= d * 0.87 + Math.sin(pi * t) * d;
  let g = c.createRadialGradient(x - d * 0.37, y - d * 0.53, 0, x, y, d);
  ["#bcdfff", "#538fff", "#175bff", "#0333d5", "#1847ec"].forEach((col, i) =>
    g.addColorStop([0, 0.25, 0.58, 0.91, 1][i], col),
  );
  disk(x, y, d, g);
}
function resize() {
  W = innerWidth;
  H = innerHeight;
  let d = Math.min(devicePixelRatio, 3);
  canvas.width = W * d;
  canvas.height = H * d;
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  c.scale(d, d);
  c.lineJoin = "round";
  draw();
}
function show(html) {
  $("article").innerHTML = html;
  modal.showModal();
}
function act(j) {
  if (busy || modal.open) return;
  let prev = pos,
    from = angle;
  if (j === "undo") {
    if (!history.length) return;
    [pos, angle, m] = history.pop();
  } else {
    history.push([pos, angle, m]);
    if (typeof j === "number") {
      pos = j;
      let k = K.indexOf(j);
      if (k >= 0) m |= 1 << k;
    } else angle += j === "R" ? 1 : -1;
  }
  const end = angle;
  r = ((end % 4) + 4) % 4;
  beep(end !== from ? 310 : 470 + pos * 21);
  busy = true;
  let start = performance.now();
  function frame(now) {
    let u = Math.min(
        1,
        Math.max(0, (now - start) / (end === from ? 215 : 475)),
      ),
      t = u * u * (3 - 2 * u);
    angle = from + (end - from) * t;
    draw(t, prev);
    if (u < 1) return requestAnimationFrame(frame);
    busy = false;
    update();
    if (pos === P.length - 1 && m === (1 << K.length) - 1) {
      if (!solved.includes(level)) solved.push(level);
      localStorage.orbitDone = JSON.stringify(solved);
      beep(980);
      show(
        "<h2>ステージクリア</h2>STAGE " +
          pad(level + 1) +
          "　·　" +
          history.length +
          ' 手<button id="next">' +
          (level === 11 ? "ステージ選択" : "次のステージへ") +
          "</button>",
      );
      $("#next").onclick = () => (level === 11 ? menu() : load(level + 1));
    }
  }
  requestAnimationFrame(frame);
}
function menu() {
  if (busy) return;
  show(
    '<h2>ステージ選択</h2><div class="grid">' +
      levels
        .map(
          (_, i) =>
            '<button class="' +
            (i === level ? "current " : "") +
            (solved.includes(i) ? "done" : "") +
            '">' +
            pad(i + 1) +
            "</button>",
        )
        .join("") +
      "</div>",
  );
  document
    .querySelectorAll(".grid button")
    .forEach((b, i) => (b.onclick = () => load(i)));
}
$("#menu").onclick = menu;
$("#close").onclick = () => modal.close();
$("#help").onclick = () => {
  if (busy) return;
  show(
    '<h2>遊び方</h2><p>青い点のある足場をタップして、球を青い輪まで運びましょう。</p><p>左右にスワイプするか、下の回転ボタン、または ← → キーで視点を変更。離れた足場も、画面上で上面の辺が合うと渡れます。</p><p>金の結晶がある面では、すべて集めてからゴールへ。回転も1手です。</p><button id="hint">次の一手を見る</button>',
  );
  $("#hint").onclick = () => {
    let j = solve(levels[level], pos, r, m)[0];
    modal.close();
    $("#tip").textContent =
      j === "L"
        ? "左に回転"
        : j === "R"
          ? "右に回転"
          : j == null
            ? "クリア済み"
            : "丸で囲まれた足場へ";
    if (typeof j === "number") {
      c.beginPath();
      c.arc(...targets[j], S * 0.39, 0, pi * 2);
      c.lineWidth = 3;
      c.strokeStyle = "#255aff";
      c.stroke();
    }
  };
};
$("#reset").onclick = () => {
  if (!busy) load(level);
};
$("#undo").onclick = () => act("undo");
$("#left").onclick = () => act("L");
$("#right").onclick = () => act("R");
onkeydown = (e) => {
  if (!modal.open && !e.repeat)
    ({
      ArrowLeft: $("#left"),
      ArrowRight: $("#right"),
      z: $("#undo"),
      r: $("#reset"),
    })[e.key]?.click();
};
let anchor;
function hit(x, y) {
  return E[r][pos]
    .map((j) => [j, Math.hypot(x - targets[j][0], (y - targets[j][1]) * 1.42)])
    .sort((a, b) => a[1] - b[1])
    .find((v) => v[1] < S * 0.69)?.[0];
}
canvas.onpointerdown = (e) => {
  if (!busy) {
    anchor = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  }
};
canvas.onpointermove = (e) =>
  (canvas.style.cursor =
    hit(e.clientX, e.clientY) != null ? "pointer" : "grab");
canvas.onpointerup = (e) => {
  if (anchor == null) return;
  let d = e.clientX - anchor;
  anchor = null;
  if (Math.abs(d) > 38) return act(d > 0 ? "L" : "R");
  let j = hit(e.clientX, e.clientY);
  if (j != null) act(j);
  else $("#tip").textContent = "青い点のある足場へ移動できます";
};
onresize = resize;
W = innerWidth;
H = innerHeight;
load(Number(localStorage.orbitStage) || 0);
resize();
