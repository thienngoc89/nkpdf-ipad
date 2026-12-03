import { Alg, cube3x3x3, randomScrambleForEvent } from "../dist/cubing-vendor.js";

export const FACE_NAMES = ["U", "L", "F", "R", "B", "D"];

// WCA default center colors: 0:U=W, 1:L=O, 2:F=G, 3:R=R, 4:B=B, 5:D=Y
export const WCA_COLORS = ["W", "O", "G", "R", "B", "Y"];

// After base z2 rotation: U=Y, L=R, F=G, R=O, B=B, D=W
export const BASE_FRAME_ALG = "z2";

export const COLOR_HEX = {
  W: "#f8fafc",
  Y: "#facc15",
  G: "#22c55e",
  B: "#2563eb",
  R: "#ef4444",
  O: "#f97316",
};

export const COLOR_LABEL_VI = {
  W: "Trắng",
  Y: "Vàng",
  G: "Xanh lá",
  B: "Xanh dương",
  R: "Đỏ",
  O: "Cam",
};

// Edge definitions in cubing.js cube3x3x3 KPuzzle:
// Each edge piece i has 2 stickers: [faceA, idxA, faceB, idxB]
// Face grid indices 0..8 (row-major looking straight at the face):
// 0 1 2
// 3 4 5
// 6 7 8
const EDGE_STICKERS = [
  ["U", 7, "F", 1], // 0: UF
  ["U", 5, "R", 1], // 1: UR
  ["U", 1, "B", 1], // 2: UB
  ["U", 3, "L", 1], // 3: UL
  ["D", 1, "F", 7], // 4: DF
  ["D", 5, "R", 7], // 5: DR
  ["D", 7, "B", 7], // 6: DB
  ["D", 3, "L", 7], // 7: DL
  ["F", 5, "R", 3], // 8: FR
  ["F", 3, "L", 5], // 9: FL
  ["B", 3, "R", 5], // 10: BR
  ["B", 5, "L", 3], // 11: BL
];

// Corner definitions in cubing.js cube3x3x3 KPuzzle:
// Each corner piece i has 3 stickers in clockwise order: [f0, i0, f1, i1, f2, i2]
const CORNER_STICKERS = [
  ["U", 8, "R", 0, "F", 2], // 0: URF
  ["U", 2, "B", 0, "R", 2], // 1: UBR
  ["U", 0, "L", 0, "B", 2], // 2: ULB
  ["U", 6, "F", 0, "L", 2], // 3: UFL
  ["D", 2, "F", 8, "R", 6], // 4: DFR
  ["D", 0, "L", 8, "F", 6], // 5: DLF
  ["D", 6, "B", 8, "L", 6], // 6: DBL
  ["D", 8, "R", 8, "B", 6], // 7: DRB
];

const VALID_MOVE_RE = /^([UDFBLRudfblrMESxyz]|[UDFBLR]w)(2'?|'?)?$/;

export function normalizeNotation(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u2018\u2019\u2032\u0060\u00B4]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Safely parse and validate an algorithm string BEFORE expanding groups.
 * Enforces maxLength (5000), maxDepth (8), maxExpandedMoves (500).
 * Never silently drops invalid tokens.
 */
export function parseAlgSafe(rawInput, opts = {}) {
  const maxLength = opts.maxLength ?? 5000;
  const maxDepth = opts.maxDepth ?? 8;
  const maxMoves = opts.maxMoves ?? 500;

  if (typeof rawInput !== "string") {
    return { ok: false, error: "Công thức phải là chuỗi ký tự.", position: 0, raw: String(rawInput ?? "") };
  }
  const normalized = normalizeNotation(rawInput);
  if (normalized.length > maxLength) {
    return {
      ok: false,
      error: `Công thức quá dài (${normalized.length} > ${maxLength} ký tự).`,
      position: maxLength,
      raw: rawInput,
    };
  }
  if (!normalized) {
    return { ok: true, normalized: "", tokens: [], expandedTokens: [], alg: new Alg("") };
  }

  // Tokenize respecting parentheses and repetition multipliers
  const tokens = [];
  let i = 0;
  let depth = 0;
  const stack = [{ count: 0, startPos: 0 }];

  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === " ") {
      i++;
      continue;
    }
    if (ch === "(") {
      depth++;
      if (depth > maxDepth) {
        return {
          ok: false,
          error: `Độ sâu ngoặc vượt quá giới hạn (${maxDepth}).`,
          position: i,
          raw: rawInput,
        };
      }
      stack.push({ count: 0, startPos: i });
      i++;
      continue;
    }
    if (ch === ")") {
      if (depth === 0) {
        return { ok: false, error: "Dấu ngoặc đóng ')' không khớp.", position: i, raw: rawInput };
      }
      i++;
      let repStr = "";
      while (i < normalized.length && /[0-9']/.test(normalized[i])) {
        repStr += normalized[i];
        i++;
      }
      const isInv = repStr.endsWith("'");
      const numStr = isInv ? repStr.slice(0, -1) : repStr;
      const rep = numStr ? parseInt(numStr, 10) : 1;
      if (!Number.isFinite(rep) || rep < 1 || rep > 100) {
        return { ok: false, error: `Số lần lặp nhóm không hợp lệ: "${repStr}".`, position: i, raw: rawInput };
      }
      const frame = stack.pop();
      depth--;
      const added = frame.count * rep;
      const parent = stack[stack.length - 1];
      parent.count += added;
      if (parent.count > maxMoves) {
        return {
          ok: false,
          error: `Số nước sau khi mở rộng vượt quá ${maxMoves} nước.`,
          position: i,
          raw: rawInput,
        };
      }
      continue;
    }
    if (ch === "[" || ch === "]") {
      return {
        ok: false,
        error: `Ký tự '${ch}' không hợp lệ trong công thức xoay (hãy tách AUF ra khỏi ngoặc vuông).`,
        position: i,
        raw: rawInput,
      };
    }

    const start = i;
    while (i < normalized.length && !/[\s()]/.test(normalized[i])) {
      i++;
    }
    const tok = normalized.slice(start, i);
    if (!VALID_MOVE_RE.test(tok)) {
      return {
        ok: false,
        error: `Nước xoay không hợp lệ: "${tok}" tại vị trí ${start}.`,
        position: start,
        token: tok,
        raw: rawInput,
      };
    }
    tokens.push(tok);
    stack[stack.length - 1].count += 1;
    if (stack[stack.length - 1].count > maxMoves) {
      return {
        ok: false,
        error: `Tổng số nước vượt quá ${maxMoves} nước.`,
        position: start,
        raw: rawInput,
      };
    }
  }

  if (depth !== 0) {
    return {
      ok: false,
      error: "Thiếu dấu ngoặc đóng ')'.",
      position: stack[stack.length - 1].startPos,
      raw: rawInput,
    };
  }

  try {
    const alg = Alg.fromString(normalized);
    const expanded = Array.from(alg.expand().childAlgNodes()).map((n) => n.toString());
    if (expanded.length > maxMoves) {
      return {
        ok: false,
        error: `Tổng số nước sau khi mở rộng (${expanded.length}) vượt quá ${maxMoves}.`,
        position: 0,
        raw: rawInput,
      };
    }
    return {
      ok: true,
      normalized,
      tokens,
      expandedTokens: expanded,
      alg,
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || "Lỗi cú pháp công thức.",
      position: 0,
      raw: rawInput,
    };
  }
}

export function invertAlgString(rawInput) {
  const parsed = parseAlgSafe(rawInput);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.alg.invert().toString();
}

let cachedEnginePromise = null;

export async function getRubikEngine() {
  if (!cachedEnginePromise) {
    cachedEnginePromise = cube3x3x3.kpuzzle().then((kpuzzle) => {
      const wcaSolved = kpuzzle.defaultPattern();
      const baseSolved = wcaSolved.applyAlg(BASE_FRAME_ALG);

      function applyAlg(pattern, algInput) {
        if (!algInput) return pattern;
        const parsed = typeof algInput === "string" ? parseAlgSafe(algInput) : { ok: true, alg: algInput };
        if (!parsed.ok) throw new Error(parsed.error);
        return pattern.applyAlg(parsed.alg);
      }

      function applyMove(pattern, moveStr) {
        return pattern.applyMove(moveStr);
      }

      function patternFromSetup(setupAlg = "") {
        return setupAlg ? applyAlg(baseSolved, setupAlg) : baseSolved;
      }

      function patternToStickers(pattern) {
        const faces = {
          U: new Array(9).fill("?"),
          L: new Array(9).fill("?"),
          F: new Array(9).fill("?"),
          R: new Array(9).fill("?"),
          B: new Array(9).fill("?"),
          D: new Array(9).fill("?"),
        };

        const { EDGES, CORNERS, CENTERS } = pattern.patternData;

        // Centers
        FACE_NAMES.forEach((fName, idx) => {
          const pieceId = CENTERS.pieces[idx];
          faces[fName][4] = WCA_COLORS[pieceId];
        });

        // Edges
        for (let slot = 0; slot < 12; slot++) {
          const pieceId = EDGES.pieces[slot];
          const ori = EDGES.orientation[slot];
          const slotDef = EDGE_STICKERS[slot];
          const pieceDef = EDGE_STICKERS[pieceId];
          const c0 = WCA_COLORS[FACE_NAMES.indexOf(pieceDef[0])];
          const c1 = WCA_COLORS[FACE_NAMES.indexOf(pieceDef[2])];
          const colors = ori === 0 ? [c0, c1] : [c1, c0];
          faces[slotDef[0]][slotDef[1]] = colors[0];
          faces[slotDef[2]][slotDef[3]] = colors[1];
        }

        // Corners
        for (let slot = 0; slot < 8; slot++) {
          const pieceId = CORNERS.pieces[slot];
          const ori = CORNERS.orientation[slot];
          const slotDef = CORNER_STICKERS[slot];
          const pieceDef = CORNER_STICKERS[pieceId];
          const origColors = [
            WCA_COLORS[FACE_NAMES.indexOf(pieceDef[0])],
            WCA_COLORS[FACE_NAMES.indexOf(pieceDef[2])],
            WCA_COLORS[FACE_NAMES.indexOf(pieceDef[4])],
          ];
          for (let k = 0; k < 3; k++) {
            const targetFace = slotDef[k * 2];
            const targetIdx = slotDef[k * 2 + 1];
            const srcIdx = (k - ori + 3) % 3;
            faces[targetFace][targetIdx] = origColors[srcIdx];
          }
        }

        return faces;
      }

      function serializePattern(pattern) {
        const d = pattern.patternData;
        return JSON.stringify({
          e: d.EDGES.pieces,
          eo: d.EDGES.orientation,
          c: d.CORNERS.pieces,
          co: d.CORNERS.orientation,
          m: d.CENTERS.pieces,
        });
      }

      function isSolved(pattern) {
        const stickers = patternToStickers(pattern);
        for (const f of FACE_NAMES) {
          const centerColor = stickers[f][4];
          for (let i = 0; i < 9; i++) {
            if (stickers[f][i] !== centerColor) return false;
          }
        }
        return true;
      }

      function generatePracticeScramble(length = 20) {
        const faces = ["U", "D", "R", "L", "F", "B"];
        const axis = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
        const mods = ["", "'", "2"];
        const out = [];
        let lastFace = "";
        let lastAxis = -1;
        let prevAxis = -1;
        for (let i = 0; i < length; i++) {
          let f;
          do {
            f = faces[Math.floor(Math.random() * faces.length)];
          } while (
            f === lastFace ||
            (axis[f] === lastAxis && axis[f] === prevAxis)
          );
          const m = mods[Math.floor(Math.random() * mods.length)];
          out.push(f + m);
          prevAxis = lastAxis;
          lastAxis = axis[f];
          lastFace = f;
        }
        return out.join(" ");
      }

      async function generateWcaScramble() {
        try {
          const alg = await randomScrambleForEvent("333");
          return { alg: alg.toString(), official: true };
        } catch (_) {
          return { alg: generatePracticeScramble(20), official: false };
        }
      }

      return {
        kpuzzle,
        wcaSolved,
        baseSolved,
        applyAlg,
        applyMove,
        patternFromSetup,
        patternToStickers,
        serializePattern,
        isSolved,
        generatePracticeScramble,
        generateWcaScramble,
      };
    });
  }
  return cachedEnginePromise;
}
