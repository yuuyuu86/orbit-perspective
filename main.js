import { createBoard, elevation } from "./scene.js";
import levels from "./levels.mjs";
import { edges, solve } from "./logic.mjs";
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  board = createBoard(canvas),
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
let anchor,
  highlight,
  pitch = elevation,
  S;
function load(n) {
  modal.close();
  level = n;
  localStorage.orbitStage = n;
  ({ p: P, k: K } = levels[n]);
  E = edges(P);
  pos = r = m = angle = 0;
  history = [];
  board.build(P, n);
  $("#stage").innerHTML = "STAGE " + pad(n + 1) + " <span>/ 12</span>";
  $("h1").textContent = names[n];
  update();
}
function update() {
  highlight = null;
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
      : "ドラッグで視点を回転　·　青い点をタップして移動"
    : "左右にドラッグして、道をつなげよう";
  draw();
}

function draw(t = 1, prev = pos) {
  const state = board.render({
    angle,
    pitch,
    pos,
    prev,
    t,
    highlight,
    available: E[r][pos],
    remaining: K.filter((_, i) => !((m >> i) & 1)),
    looking: !!anchor?.moved || pitch !== elevation || !Number.isInteger(angle),
  });
  targets = state.targets;
  S = state.scale;
}
function resize() {
  board.resize(innerWidth, innerHeight);
  draw();
}
function show(html) {
  $("article").innerHTML = html;
  modal.showModal();
}
function act(j) {
  if (busy || anchor || modal.open) return;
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
  if (busy || anchor) return;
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
  if (busy || anchor) return;
  show(
    '<h2>遊び方</h2><p>青い点のある足場をタップして、球を青い輪まで運びましょう。</p><p>左右にドラッグして回転、上下で傾きを調整。離すと最寄りの視点にそろいます。回転ボタンや ← → キーでも操作できます。離れた足場も、画面上で上面の辺が合うと渡れます。</p><p>金の結晶がある面では、すべて集めてからゴールへ。回転も1手です。</p><button id="hint">次の一手を見る</button>',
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
      highlight = j;
      draw();
    }
  };
};
$("#reset").onclick = () => {
  if (!busy && !anchor) load(level);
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
function hit(x, y) {
  return E[r][pos]
    .map((j) => [j, Math.hypot(x - targets[j][0], (y - targets[j][1]) * 1.42)])
    .sort((a, b) => a[1] - b[1])
    .find((v) => v[1] < S * 0.69)?.[0];
}

function track(e) {
  const dx = e.clientX - anchor.x,
    dy = e.clientY - anchor.y;
  if (!anchor.moved && Math.hypot(dx, dy) < 6) return;
  anchor.moved = true;
  angle = anchor.start - dx / Math.min(240, innerWidth * 0.34);
  pitch = Math.max(
    0.09,
    Math.min(1.48, elevation + dy / Math.min(350, innerHeight * 0.48)),
  );
}
canvas.onpointerdown = (e) => {
  if (busy || anchor || !e.isPrimary || e.button !== 0) return;
  anchor = { id: e.pointerId, x: e.clientX, y: e.clientY, start: angle };
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = "grabbing";
};
canvas.onpointermove = (e) => {
  if (!anchor) {
    canvas.style.cursor =
      hit(e.clientX, e.clientY) != null ? "pointer" : "grab";
    return;
  }
  if (anchor.id !== e.pointerId) return;
  track(e);
  if (anchor.moved && !anchor.pending) {
    const drag = anchor;
    drag.pending = requestAnimationFrame(() => {
      drag.pending = null;
      if (anchor === drag) draw();
    });
  }
};
function release(e, cancel = false) {
  if (!anchor || e.pointerId !== anchor.id) return;
  if (!cancel) track(e);
  const { start, moved } = anchor;
  anchor = null;
  canvas.style.cursor = "grab";
  if (!moved) {
    if (cancel) return;
    const j = hit(e.clientX, e.clientY);
    if (j != null) act(j);
    else $("#tip").textContent = "青い点のある足場へ移動できます";
    return;
  }
  const from = angle,
    tilt = pitch,
    end = cancel ? start : Math.round(from);
  // Match the cost and undo behavior of the arrow controls.
  if (end !== start) beep(310);
  const dir = Math.sign(end - start);
  for (let i = start; i !== end; i += dir) history.push([pos, i, m]);
  busy = true;
  const time = performance.now();
  function settle(now) {
    const u = Math.min(1, Math.max(0, (now - time) / 230));
    const rest = (1 - u) ** 3;
    angle = end + (from - end) * rest;
    pitch = elevation + (tilt - elevation) * rest;
    if (u < 1) {
      draw();
      requestAnimationFrame(settle);
      return;
    }
    r = ((end % 4) + 4) % 4;
    busy = false;
    update();
  }
  requestAnimationFrame(settle);
}
canvas.onpointerup = (e) => release(e);
canvas.onpointercancel = canvas.onlostpointercapture = (e) => release(e, true);
onresize = resize;
board.resize(innerWidth, innerHeight);
load(Number(localStorage.orbitStage) || 0);
