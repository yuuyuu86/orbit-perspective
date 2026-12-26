import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const elevation = Math.atan(1 / Math.SQRT2);
export function createBoard(canvas) {
  if (!canvas.getContext("webgl2", { alpha: true, antialias: true })) {
    document.querySelector("h1").textContent = "WebGL 2 が必要です";
    document.querySelector("#tip").textContent =
      "ブラウザのグラフィック アクセラレーションを有効にしてください";
    throw new Error("WebGL 2 unavailable");
  }
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
  const world = new T.Scene(),
    pieces = new T.Scene();
  const suns = [];
  for (const scene of [world, pieces]) {
    const sun = new T.DirectionalLight(0xf4faff, 1.76);
    suns.push(sun);
    scene.add(new T.HemisphereLight(0xffffff, 0x89adff, 1.84), sun);
  }
  const tileMat = new T.MeshPhongMaterial({
    color: 0xffffff,
    specular: 0x222844,
    vertexColors: true,
  });
  const geometries = new Map();
  function tile(h) {
    if (!geometries.has(h)) {
      const geometry = new RoundedBoxGeometry(0.994, h, 0.994, 3, 0.035);
      const { position, normal } = geometry.attributes,
        colors = [];
      for (let i = 0; i < position.count; i++) {
        const color = new T.Color(0x9cbdff).lerp(
          new T.Color(0xc8dbff),
          position.getY(i) / h + 0.5,
        );
        color.lerp(new T.Color(0xffffff), Math.max(0, normal.getY(i)));
        colors.push(color.r, color.g, color.b);
      }
      geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      geometries.set(h, geometry);
    }
    return new T.Mesh(geometries.get(h), tileMat);
  }
  const fragments = [
    [-0.4, 0.27, 0.16],
    [0.41, 0.64, 0.23],
    [0.24, 0.94, 0.12],
    [-0.23, 0.04, 0.1],
    [-0.44, 0.77, 0.12],
    [0.46, 0.32, 0.08],
  ].map(([u, v, size]) => {
    const cube = tile(1);
    cube.scale.setScalar(size);
    world.add(cube);
    return { cube, u, v };
  });
  const blocks = new T.Group();
  world.add(blocks);
  const sphere = new T.Mesh(
    new T.SphereGeometry(0.303, 48, 32),
    new T.MeshPhongMaterial({
      color: 0x1255ff,
      emissive: 0x02128c,
      shininess: 32,
      specular: 0x9bcaff,
    }),
  );
  pieces.add(sphere);
  function ring(inner, outer, color, height) {
    const mesh = new T.Mesh(
      new T.RingGeometry(inner, outer, 64),
      new T.MeshBasicMaterial({ color }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = height;
    return mesh;
  }
  const diamond = new T.OctahedronGeometry(0.176);
  function gem(color) {
    const mesh = new T.Mesh(
      diamond,
      new T.MeshPhongMaterial({
        color,
        flatShading: true,
        emissive: color,
        emissiveIntensity: 0.23,
      }),
    );
    mesh.scale.y = 1.43;
    mesh.position.y = 0.51;
    mesh.rotation.y = 0.23;
    return mesh;
  }
  const goal = new T.Group();
  goal.add(
    ring(0.23, 0.32, 0x2156ff, 0.016),
    ring(0.32, 0.37, 0xbad5ff, 0.016),
    gem(0x215aff),
  );
  const keys = [gem(0xffa300), gem(0xffa300), gem(0xffa300)];
  const hint = ring(0.385, 0.433, 0x285aff, 0.024);
  const markers = Array.from({ length: 4 }, () => {
    const dot = new T.Group();
    dot.add(
      ring(0, 0.089, 0x245aff, 0.026),
      ring(0.089, 0.14, 0xbcd6ff, 0.026),
    );
    return dot;
  });
  const contact = new T.Group();
  for (let i = 1; i <= 12; i++) {
    const layer = ring(0, 0.12 + i * 0.022, 0x1439b0, 0.004 + i * 0.0003);
    layer.material.transparent = true;
    layer.material.opacity = 0.065;
    contact.add(layer);
  }
  pieces.add(contact, goal, hint, ...keys, ...markers);
  let points, corners, width, height, firstStage;
  const shade = document.createElement("div");
  shade.className = "shadow";
  canvas.before(shade);
  function build(P, n) {
    firstStage = n === 0;
    blocks.clear();
    points = P.map((p) => new T.Vector3(...p));
    corners = [];
    points.forEach((p, i) => {
      const h = n
        ? 0.56
        : [1.65, 1.32, 2.32, 1.75, 1.2, 0.76, 1.48, 0.99, 0.72, 1.27, 1.86][i];
      const mesh = tile(h);
      mesh.position.copy(p);
      mesh.position.y -= h / 2;
      blocks.add(mesh);
      for (const x of [-0.5, 0.5])
        for (const z of [-0.5, 0.5])
          for (const y of [-h, 0]) corners.push(new T.Vector3(x, y, z).add(p));
    });
    goal.position.copy(points.at(-1));
  }
  function resize(w, h) {
    width = w;
    height = h;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h);
  }
  function render({
    angle,
    pitch,
    pos,
    prev,
    t,
    available,
    remaining,
    highlight,
    looking,
  }) {
    const a = Math.PI / 4 + (angle * Math.PI) / 2;
    camera.position.setFromSphericalCoords(40, Math.PI / 2 - pitch, a);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    for (const sun of suns)
      sun.position.set(-1, 1, 0.36).applyQuaternion(camera.quaternion);
    // Fit the full model in the space between the title and controls.
    const bounds = new T.Box3();
    for (const v of corners)
      bounds.expandByPoint(v.clone().applyMatrix4(camera.matrixWorldInverse));
    const { min, max } = bounds;
    max.y += 0.85;
    const top = height * (height < 561 ? 0.16 : width < 681 ? 0.255 : 0.195);
    const bottom = height - (height < 561 ? 72 : height * 0.1 + 80);
    const scale = Math.min(
      (width * 0.86) / (max.x - min.x),
      (bottom - top) / (max.y - min.y),
      width * 0.128,
    );
    camera.left = (min.x + max.x - width / scale) / 2;
    camera.right = camera.left + width / scale;
    camera.top = (min.y + max.y + (top + bottom) / scale) / 2;
    camera.bottom = camera.top - height / scale;
    camera.updateProjectionMatrix();
    shade.style.top = bottom + "px";
    shade.style.width = scale * 6 + "px";
    for (const { cube, u, v } of fragments) {
      cube.visible = firstStage;
      cube.position
        .set(
          u * Math.min(2, (21 * scale) / width),
          1 - (2 * (top + v * (bottom - top))) / height,
          0,
        )
        .unproject(camera);
    }
    const targets = points.map((p) => {
      const v = p.clone().project(camera);
      return [((1 + v.x) * width) / 2, ((1 - v.y) * height) / 2];
    });
    contact.position.lerpVectors(points[prev], points[pos], t);
    sphere.position.copy(contact.position);
    sphere.position.y += 0.304 + 0.35 * Math.sin(t * Math.PI);
    markers.forEach((o, i) => {
      o.visible = !looking && i < available.length;
      if (o.visible) o.position.copy(points[available[i]]);
    });
    keys.forEach((o, i) => {
      o.visible = i < remaining.length;
      if (o.visible) {
        o.position.copy(points[remaining[i]]);
        o.position.y += 0.5;
      }
    });
    hint.visible = highlight != null && !looking;
    if (hint.visible) hint.position.copy(points[highlight]);
    renderer.clear();
    renderer.render(world, camera);
    // Preserve real occlusion while inspecting, then expose every legal move.
    if (!looking) renderer.clearDepth();
    renderer.render(pieces, camera);
    return { targets, scale };
  }
  return { resize, build, render };
}
