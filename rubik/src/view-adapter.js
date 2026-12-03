import { COLOR_HEX, FACE_NAMES } from "./engine-adapter.js";

const COLOR_LETTER = { W: "T", Y: "V", G: "X", B: "D", R: "Đ", O: "C" };

export function renderFaceGridSVG(stickers9, opts = {}) {
  const size = opts.size || 68;
  const showLetters = Boolean(opts.showLetters);
  const pad = 2;
  const cell = (size - pad * 2) / 3;
  const gap = 1.8;

  let rects = "";
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const colCode = stickers9[idx] || "W";
      const fill = COLOR_HEX[colCode] || "#475569";
      const x = pad + c * cell + gap / 2;
      const y = pad + r * cell + gap / 2;
      const w = cell - gap;
      rects += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" rx="2.5" fill="${fill}" stroke="#0f172a" stroke-width="1"/>`;
      if (showLetters) {
        const txtColor = colCode === "W" || colCode === "Y" ? "#0f172a" : "#ffffff";
        rects += `<text x="${(x + w / 2).toFixed(1)}" y="${(y + w / 2 + 3.5).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="${txtColor}">${COLOR_LETTER[colCode] || colCode}</text>`;
      }
    }
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${rects}</svg>`;
}

export function renderSixFaceNetSVG(stickersMap, opts = {}) {
  const cell = opts.cell || 16;
  const gap = 2;
  const faceSize = cell * 3;
  const blockGap = 4;
  const pos = {
    U: [1, 0],
    L: [0, 1],
    F: [1, 1],
    R: [2, 1],
    B: [3, 1],
    D: [1, 2],
  };
  const width = 4 * faceSize + 3 * blockGap + 4;
  const height = 3 * faceSize + 2 * blockGap + 4;
  let svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="rubik-net-svg">`;
  for (const f of FACE_NAMES) {
    const [gx, gy] = pos[f];
    const ox = 2 + gx * (faceSize + blockGap);
    const oy = 2 + gy * (faceSize + blockGap);
    const arr = stickersMap[f];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const colCode = arr[r * 3 + c] || "W";
        const fill = COLOR_HEX[colCode] || "#475569";
        const x = ox + c * cell + gap / 2;
        const y = oy + r * cell + gap / 2;
        const w = cell - gap;
        svg += `<rect x="${x}" y="${y}" width="${w}" height="${w}" rx="2" fill="${fill}" stroke="#0f172a" stroke-width="0.9"/>`;
      }
    }
    svg += `<text x="${ox + faceSize / 2}" y="${oy + faceSize / 2 + 3}" text-anchor="middle" font-size="9" font-weight="800" fill="#0f172a" opacity="0.65">${f}</text>`;
  }
  svg += "</svg>";
  return svg;
}

export function renderLastLayerTopSVG(stickersMap, opts = {}) {
  const size = opts.size || 56;
  const mode = opts.mode || "pll";
  const uColor = stickersMap.U[4];
  const pad = 6;
  const inner = size - pad * 2;
  const cell = inner / 3;
  const bar = 4.2;

  let svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">`;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const col = stickersMap.U[r * 3 + c];
      const fill = mode === "oll" ? (col === uColor ? COLOR_HEX[uColor] : "#334155") : COLOR_HEX[col];
      svg += `<rect x="${(pad + c * cell + 0.8).toFixed(1)}" y="${(pad + r * cell + 0.8).toFixed(1)}" width="${(cell - 1.6).toFixed(1)}" height="${(cell - 1.6).toFixed(1)}" rx="1.5" fill="${fill}" stroke="#0f172a" stroke-width="0.7"/>`;
    }
  }
  const sideCol = (c) => (mode === "oll" ? (c === uColor ? COLOR_HEX[uColor] : "#1e293b") : COLOR_HEX[c]);

  [2, 1, 0].forEach((idx, i) => {
    svg += `<rect x="${(pad + i * cell + 1).toFixed(1)}" y="1" width="${(cell - 2).toFixed(1)}" height="${bar}" rx="1" fill="${sideCol(stickersMap.B[idx])}"/>`;
  });
  [0, 1, 2].forEach((idx, i) => {
    svg += `<rect x="${(pad + i * cell + 1).toFixed(1)}" y="${(size - bar - 1).toFixed(1)}" width="${(cell - 2).toFixed(1)}" height="${bar}" rx="1" fill="${sideCol(stickersMap.F[idx])}"/>`;
  });
  [0, 1, 2].forEach((idx, i) => {
    svg += `<rect x="1" y="${(pad + i * cell + 1).toFixed(1)}" width="${bar}" height="${(cell - 2).toFixed(1)}" rx="1" fill="${sideCol(stickersMap.L[idx])}"/>`;
  });
  [2, 1, 0].forEach((idx, i) => {
    svg += `<rect x="${(size - bar - 1).toFixed(1)}" y="${(pad + i * cell + 1).toFixed(1)}" width="${bar}" height="${(cell - 2).toFixed(1)}" rx="1" fill="${sideCol(stickersMap.R[idx])}"/>`;
  });

  svg += "</svg>";
  return svg;
}

// 3D Face Basis: origin O(row0,col0), uAxis (col +1), vAxis (row +1), normal
const FACE_3D_BASIS = {
  F: { o: [-1, 1, 1], u: [1, 0, 0], v: [0, -1, 0], n: [0, 0, 1] },
  B: { o: [1, 1, -1], u: [-1, 0, 0], v: [0, -1, 0], n: [0, 0, -1] },
  U: { o: [-1, 1, -1], u: [1, 0, 0], v: [0, 0, 1], n: [0, 1, 0] },
  D: { o: [-1, -1, 1], u: [1, 0, 0], v: [0, 0, -1], n: [0, -1, 0] },
  R: { o: [1, 1, 1], u: [0, 0, -1], v: [0, -1, 0], n: [1, 0, 0] },
  L: { o: [-1, 1, -1], u: [0, 0, 1], v: [0, -1, 0], n: [-1, 0, 0] },
};

function rotatePoint([x, y, z], yawRad, pitchRad) {
  const cy = Math.cos(yawRad);
  const sy = Math.sin(yawRad);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  const y1 = y;

  const cp = Math.cos(pitchRad);
  const sp = Math.sin(pitchRad);
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;
  return [x1, y2, z2];
}

function projectPoint([x, y, z], cx, cy, scale) {
  const camDist = 5.4;
  const factor = camDist / (camDist - z);
  return [cx + x * scale * factor, cy - y * scale * factor];
}

export class CubeViewAdapter {
  constructor(containerEl, engine) {
    this.container = containerEl;
    this.engine = engine;
    this.webglLost = false;
    this.yaw = -34;
    this.pitch = 26;
    this.showBackView = false;
    this.showLetters = false;
    this.lastStickers = engine.patternToStickers(engine.baseSolved);
    this._setupPointerOrbit();
    this.render();
  }

  _setupPointerOrbit() {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    this.container.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      try { this.container.setPointerCapture(e.pointerId); } catch (_) {}
    });

    this.container.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      this.yaw = this.yaw + dx * 0.55;
      this.pitch = Math.max(-75, Math.min(75, this.pitch + dy * 0.55));
      this.render();
    });

    const endDrag = () => { dragging = false; };
    this.container.addEventListener("pointerup", endDrag);
    this.container.addEventListener("pointercancel", endDrag);
  }

  ensureMounted() {
    this.render();
  }

  resetCamera() {
    this.yaw = -34;
    this.pitch = 26;
    this.render();
  }

  toggleBackView(show) {
    this.showBackView = Boolean(show);
    this.yaw = this.showBackView ? 146 : -34;
    this.pitch = 26;
    this.render();
  }

  syncState(args = {}) {
    if (args.pattern) {
      this.lastStickers = this.engine.patternToStickers(args.pattern);
    }
    this.render();
  }

  render() {
    if (!this.container) return;
    const size = 240;
    const cx = size / 2;
    const cy = size / 2;
    const scale = 56;
    const yawRad = (this.yaw * Math.PI) / 180;
    const pitchRad = (this.pitch * Math.PI) / 180;

    // Determine visible faces (normal z > 0) and sort back-to-front
    const visibleFaces = FACE_NAMES.map((fName) => {
      const def = FACE_3D_BASIS[fName];
      const rn = rotatePoint(def.n, yawRad, pitchRad);
      return { fName, def, nz: rn[2] };
    })
      .filter((f) => f.nz > 0.02)
      .sort((a, b) => a.nz - b.nz);

    let polys = "";
    for (const { fName, def } of visibleFaces) {
      const faceArr = this.lastStickers[fName];
      // Draw black plastic backing quad for each face
      const bPts = [
        def.o,
        [def.o[0] + 2 * def.u[0], def.o[1] + 2 * def.u[1], def.o[2] + 2 * def.u[2]],
        [def.o[0] + 2 * def.u[0] + 2 * def.v[0], def.o[1] + 2 * def.u[1] + 2 * def.v[1], def.o[2] + 2 * def.u[2] + 2 * def.v[2]],
        [def.o[0] + 2 * def.v[0], def.o[1] + 2 * def.v[1], def.o[2] + 2 * def.v[2]],
      ].map((p) => projectPoint(rotatePoint(p, yawRad, pitchRad), cx, cy, scale));
      polys += `<polygon points="${bPts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}" fill="#0b1120" stroke="#020617" stroke-width="2" stroke-linejoin="round"/>`;

      const step = 2 / 3;
      const pad = 0.065;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const u0 = c * step + pad;
          const u1 = (c + 1) * step - pad;
          const v0 = r * step + pad;
          const v1 = (r + 1) * step - pad;
          const corners = [
            [u0, v0],
            [u1, v0],
            [u1, v1],
            [u0, v1],
          ].map(([uu, vv]) => {
            const p3 = [
              def.o[0] + uu * def.u[0] + vv * def.v[0],
              def.o[1] + uu * def.u[1] + vv * def.v[1],
              def.o[2] + uu * def.u[2] + vv * def.v[2],
            ];
            return projectPoint(rotatePoint(p3, yawRad, pitchRad), cx, cy, scale);
          });
          const colCode = faceArr[r * 3 + c] || "W";
          const fill = COLOR_HEX[colCode] || "#475569";
          polys += `<polygon points="${corners.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}" fill="${fill}" stroke="#0b1120" stroke-width="1.4" stroke-linejoin="round"/>`;
        }
      }
    }

    this.container.innerHTML = `<svg viewBox="0 0 ${size} ${size}" style="width:100%;height:100%;display:block;touch-action:none;user-select:none" aria-label="Khối Rubik 3D tương tác">${polys}</svg>`;
  }
}
