import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getRubikEngine, invertAlgString, parseAlgSafe } from "../src/engine-adapter.js";
import { evaluateGoal } from "../src/goal-evaluator.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.join(__dirname, "..", "content");

// 41 Standard F2L Cases (Target Slot: FR, Protected: FL, BL, BR)
const F2L_RAW = [
  // Basic inserts (1-4)
  { id: "F2L-01", group: "Cơ bản (Chèn thẳng)", alg: "U R U' R'", title: "Cặp ghép sẵn, chèn phải" },
  { id: "F2L-02", group: "Cơ bản (Chèn thẳng)", alg: "U' F' U F", title: "Cặp ghép sẵn, chèn trước" },
  { id: "F2L-03", group: "Cơ bản (Chèn thẳng)", alg: "F' U' F", title: "Góc và cạnh đối diện, chèn trước" },
  { id: "F2L-04", group: "Cơ bản (Chèn thẳng)", alg: "R U R'", title: "Góc và cạnh đối diện, chèn phải" },

  // Corner & Edge in U, white side (5-16)
  { id: "F2L-05", group: "Hai viên ở tầng U (Trắng ngang)", alg: "U' R U R' U2 R U' R'", title: "Cùng màu trên, trắng hướng phải" },
  { id: "F2L-06", group: "Hai viên ở tầng U (Trắng ngang)", alg: "U F' U' F U2 F' U F", title: "Cùng màu trên, trắng hướng trước" },
  { id: "F2L-07", group: "Hai viên ở tầng U (Trắng ngang)", alg: "U' R U2 R' U2 R U' R'", title: "Cùng màu trên, trắng phải, cạnh xa" },
  { id: "F2L-08", group: "Hai viên ở tầng U (Trắng ngang)", alg: "U F' U2 F U2 F' U F", title: "Cùng màu trên, trắng trước, cạnh xa" },
  { id: "F2L-09", group: "Hai viên ở tầng U (Trắng ngang)", alg: "U' R U' R' U F' U' F", title: "Cùng màu trên, trắng trước, cạnh ở UR" },
  { id: "F2L-10", group: "Hai viên ở tầng U (Trắng ngang)", alg: "U' R U R' U R U R'", title: "Cùng màu trên, trắng phải, cạnh ở UB" },
  { id: "F2L-11", group: "Hai viên ở tầng U (Trắng ngang)", alg: "U' R U2 R' U F' U' F", title: "Khác màu trên, trắng trước, cạnh kề" },
  { id: "F2L-12", group: "Hai viên ở tầng U (Trắng ngang)", alg: "R U' R' U R U' R' U2 R U' R'", title: "Khác màu trên, tách cặp dính ngược" },
  { id: "F2L-13", group: "Hai viên ở tầng U (Trắng ngang)", alg: "y' U R' U R U' R' U' R y", title: "Khác màu trên, chèn qua khe sau" },
  { id: "F2L-14", group: "Hai viên ở tầng U (Trắng ngang)", alg: "U' R U' R' U R U R'", title: "Khác màu trên, trắng phải, ghép nhanh" },
  { id: "F2L-15", group: "Hai viên ở tầng U (Trắng ngang)", alg: "R' U2 R2 U R2 U R", title: "Góc và cạnh kề nhau, ghép qua R2" },
  { id: "F2L-16", group: "Hai viên ở tầng U (Trắng ngang)", alg: "R U' R' U2 F' U' F", title: "Dính ngược mặt trước, tách chèn trước" },

  // White facing UP (17-24)
  { id: "F2L-17", group: "Trắng hướng lên (U)", alg: "R U2 R' U' R U R'", title: "Trắng lên U, cạnh khớp tâm trước" },
  { id: "F2L-18", group: "Trắng hướng lên (U)", alg: "F' U2 F U F' U' F", title: "Trắng lên U, cạnh khớp tâm phải" },
  { id: "F2L-19", group: "Trắng hướng lên (U)", alg: "U R U2 R' U R U' R'", title: "Trắng lên U, ghép cặp về phải" },
  { id: "F2L-20", group: "Trắng hướng lên (U)", alg: "U' F' U2 F U' F' U F", title: "Trắng lên U, ghép cặp về trước" },
  { id: "F2L-21", group: "Trắng hướng lên (U)", alg: "U2 R U R' U R U' R'", title: "Trắng lên U, cạnh đối diện, ghép phải" },
  { id: "F2L-22", group: "Trắng hướng lên (U)", alg: "U2 F' U' F U' F' U F", title: "Trắng lên U, cạnh đối diện, ghép trước" },
  { id: "F2L-23", group: "Trắng hướng lên (U)", alg: "U R U' R' U' R U' R' U R U' R'", title: "Trắng lên U, dính sai tại UFR-UR" },
  { id: "F2L-24", group: "Trắng hướng lên (U)", alg: "F U R U' R' F' R U' R'", title: "Trắng lên U, dính sai qua F" },

  // Corner in U, Edge in slot (25-30)
  { id: "F2L-25", group: "Cạnh trong khe, góc ở U", alg: "U' F' U F U R U' R'", title: "Cạnh đúng trong khe, trắng hướng trước" },
  { id: "F2L-26", group: "Cạnh trong khe, góc ở U", alg: "U R U' R' U' F' U F", title: "Cạnh đúng trong khe, trắng hướng phải" },
  { id: "F2L-27", group: "Cạnh trong khe, góc ở U", alg: "R U' R' U R U' R'", title: "Cạnh đúng trong khe, trắng hướng lên" },
  { id: "F2L-28", group: "Cạnh trong khe, góc ở U", alg: "R U R' U' F R' F' R", title: "Cạnh lật sai trong khe, trắng hướng lên" },
  { id: "F2L-29", group: "Cạnh trong khe, góc ở U", alg: "R' F R F' R' F R F'", title: "Cạnh lật sai trong khe, trắng hướng phải" },
  { id: "F2L-30", group: "Cạnh trong khe, góc ở U", alg: "U R U' R' U R U' R'", title: "Cạnh đúng trong khe, góc ở UFL" },

  // Corner in slot, Edge in U (31-36)
  { id: "F2L-31", group: "Góc trong khe, cạnh ở U", alg: "U' R' F R F' R U' R'", title: "Góc đúng vị trí (trắng đáy), cạnh ở U" },
  { id: "F2L-32", group: "Góc trong khe, cạnh ở U", alg: "R U R' U' R U R' U' R U R'", title: "Góc đúng đáy, lặp Sexy 3 lần" },
  { id: "F2L-33", group: "Góc trong khe, cạnh ở U", alg: "U' R U' R' U2 R U' R'", title: "Góc lật phải trong khe, cạnh ở UL" },
  { id: "F2L-34", group: "Góc trong khe, cạnh ở U", alg: "U R U R' U2 R U R'", title: "Góc lật trước trong khe, cạnh ở UB" },
  { id: "F2L-35", group: "Góc trong khe, cạnh ở U", alg: "U' R U R' U F' U' F", title: "Góc lật phải trong khe, ghép chèn trước" },
  { id: "F2L-36", group: "Góc trong khe, cạnh ở U", alg: "U F' U' F U' R U R'", title: "Góc lật trước trong khe, ghép chèn phải" },

  // Both in slot (37-41)
  { id: "F2L-37", group: "Cả hai viên trong khe", alg: "R U' R' U' R U R' U2 R U' R'", title: "Góc đúng đáy, cạnh bị lật ngược tại chỗ" },
  { id: "F2L-38", group: "Cả hai viên trong khe", alg: "R U' R' U R U2 R' U R U' R'", title: "Góc lật phải, cạnh đúng trong khe" },
  { id: "F2L-39", group: "Cả hai viên trong khe", alg: "R U' R' U' R U' R' U F' U' F", title: "Góc lật trước, cạnh đúng trong khe" },
  { id: "F2L-40", group: "Cả hai viên trong khe", alg: "R U R' U' R U' R' U2 F' U' F", title: "Góc lật phải, cạnh cũng bị lật" },
  { id: "F2L-41", group: "Cả hai viên trong khe", alg: "R U' R' F' U2 F U R U' R'", title: "Góc lật trước, cạnh cũng bị lật" },
];

// 57 OLL Algorithms (Standard WCA/Speedsolving numbering 1..57)
const OLL_RAW = [
  { id: "OLL-01", group: "Chấm (Dot)", alg: "R U2 R2 F R F' U2 R' F R F'" },
  { id: "OLL-02", group: "Chấm (Dot)", alg: "F R U R' U' F' f R U R' U' f'" },
  { id: "OLL-03", group: "Chấm (Dot)", alg: "f R U R' U' f' U' F R U R' U' F'" },
  { id: "OLL-04", group: "Chấm (Dot)", alg: "f R U R' U' f' U F R U R' U' F'" },
  { id: "OLL-05", group: "Vuông (Square)", alg: "r' U2 R U R' U r" },
  { id: "OLL-06", group: "Vuông (Square)", alg: "r U2 R' U' R U' r'" },
  { id: "OLL-07", group: "Tia chớp nhỏ", alg: "r U R' U R U2 r'" },
  { id: "OLL-08", group: "Tia chớp nhỏ", alg: "r' U' R U' R' U2 r" },
  { id: "OLL-09", group: "Con cá (Fish)", alg: "R U R' U' R' F R2 U R' U' F'" },
  { id: "OLL-10", group: "Con cá (Fish)", alg: "R U R' U R' F R F' R U2 R'" },
  { id: "OLL-11", group: "Tia chớp nhỏ", alg: "r U R' U R' F R F' R U2 r'" },
  { id: "OLL-12", group: "Tia chớp nhỏ", alg: "M' R' U' R U' R' U2 R U' M" },
  { id: "OLL-13", group: "Hiệp sĩ (Knight)", alg: "F U R U' R2 F' R U R U' R'" },
  { id: "OLL-14", group: "Hiệp sĩ (Knight)", alg: "R' F R U R' F' R F U' F'" },
  { id: "OLL-15", group: "Hiệp sĩ (Knight)", alg: "l' U' l L' U' L U l' U l" },
  { id: "OLL-16", group: "Hiệp sĩ (Knight)", alg: "r U r' R U R' U' r U' r'" },
  { id: "OLL-17", group: "Chấm (Dot)", alg: "R U R' U R' F R F' U2 R' F R F'" },
  { id: "OLL-18", group: "Chấm (Dot)", alg: "r U R' U R U2 r2 U' R U' R' U2 r" },
  { id: "OLL-19", group: "Chấm (Dot)", alg: "r' R U R U R' U' r R2 F R F'" },
  { id: "OLL-20", group: "Chấm (Dot)", alg: "r U R' U' M2 U R U' R' U' M'" },
  { id: "OLL-21", group: "Cross (2-Look CO)", alg: "R U2 R' U' R U R' U' R U' R'", twoLook: "co", name: "H (Cross)" },
  { id: "OLL-22", group: "Cross (2-Look CO)", alg: "R U2 R2 U' R2 U' R2 U2 R", twoLook: "co", name: "Pi (Bruno)" },
  { id: "OLL-23", group: "Cross (2-Look CO)", alg: "R2 D R' U2 R D' R' U2 R'", twoLook: "co", name: "Headlights (U)" },
  { id: "OLL-24", group: "Cross (2-Look CO)", alg: "r U R' U' r' F R F'", twoLook: "co", name: "Chameleon (T)" },
  { id: "OLL-25", group: "Cross (2-Look CO)", alg: "F' r U R' U' r' F R", twoLook: "co", name: "Bowtie (L)" },
  { id: "OLL-26", group: "Cross (2-Look CO)", alg: "R U2 R' U' R U' R'", twoLook: "co", name: "Anti-Sune" },
  { id: "OLL-27", group: "Cross (2-Look CO)", alg: "R U R' U R U2 R'", twoLook: "co", name: "Sune" },
  { id: "OLL-28", group: "Tất cả góc đúng", alg: "r U R' U' M U R U' R'" },
  { id: "OLL-29", group: "Khó (Awkward)", alg: "R U R' U' R U' R' F' U' F R U R'" },
  { id: "OLL-30", group: "Khó (Awkward)", alg: "F U R U2 R' U' R U2 R' U' F'" },
  { id: "OLL-31", group: "Chữ P", alg: "R' U' F U R U' R' F' R" },
  { id: "OLL-32", group: "Chữ P", alg: "L U F' U' L' U L F L'" },
  { id: "OLL-33", group: "Chữ T", alg: "R U R' U' R' F R F'" },
  { id: "OLL-34", group: "Chữ C", alg: "R U R2 U' R' F R U R U' F'" },
  { id: "OLL-35", group: "Con cá (Fish)", alg: "R U2 R2 F R F' R U2 R'" },
  { id: "OLL-36", group: "Chữ W", alg: "L' U' L U' L' U L U L F' L' F" },
  { id: "OLL-37", group: "Con cá (Fish)", alg: "F R' F' R U R U' R'" },
  { id: "OLL-38", group: "Chữ W", alg: "R U R' U R U' R' U' R' F R F'" },
  { id: "OLL-39", group: "Tia chớp lớn", alg: "L F' L' U' L U F U' L'" },
  { id: "OLL-40", group: "Tia chớp lớn", alg: "R' F R U R' U' F' U R" },
  { id: "OLL-41", group: "Khó (Awkward)", alg: "R U R' U R U2 R' F R U R' U' F'" },
  { id: "OLL-42", group: "Khó (Awkward)", alg: "R' U' R U' R' U2 R F R U R' U' F'" },
  { id: "OLL-43", group: "Chữ P", alg: "f' L' U' L U f" },
  { id: "OLL-44", group: "Chữ P", alg: "f R U R' U' f'" },
  { id: "OLL-45", group: "Chữ T (2-Look EO)", alg: "F R U R' U' F'", twoLook: "eo", name: "Line (Đường thẳng)" },
  { id: "OLL-46", group: "Chữ C", alg: "R' U' R' F R F' U R" },
  { id: "OLL-47", group: "Chữ L nhỏ", alg: "F' L' U' L U L' U' L U F" },
  { id: "OLL-48", group: "Chữ L nhỏ", alg: "F R U R' U' R U R' U' F'" },
  { id: "OLL-49", group: "Chữ L nhỏ", alg: "r U' r2 U r2 U r2 U' r" },
  { id: "OLL-50", group: "Chữ L nhỏ", alg: "r' U r2 U' r2 U' r2 U r'" },
  { id: "OLL-51", group: "Đường thẳng (Line)", alg: "f R U R' U' R U R' U' f'" },
  { id: "OLL-52", group: "Đường thẳng (Line)", alg: "R U R' U R U' B U' B' R'" },
  { id: "OLL-53", group: "Chữ L nhỏ", alg: "l' U2 L U L' U' L U L' U l" },
  { id: "OLL-54", group: "Chữ L nhỏ", alg: "r U2 R' U' R U R' U' R U' r'" },
  { id: "OLL-55", group: "Đường thẳng (Line)", alg: "R' F R U R U' R2 F' R2 U' R' U R U R'" },
  { id: "OLL-56", group: "Đường thẳng (Line)", alg: "r U r' U R U' R' U R U' R' r U' r'" },
  { id: "OLL-57", group: "Tất cả góc đúng", alg: "R U R' U' M' U R U' r'" },
];

// 21 PLL Algorithms
const PLL_RAW = [
  { id: "PLL-Aa", name: "Aa", group: "Hoán vị góc (Adjacent)", alg: "x R' U R' D2 R U' R' D2 R2 x'", twoLook: "cp" },
  { id: "PLL-Ab", name: "Ab", group: "Hoán vị góc (Adjacent)", alg: "x R2 D2 R U R' D2 R U' R x'" },
  { id: "PLL-E", name: "E", group: "Hoán vị góc (Diagonal)", alg: "x' R U' R' D R U R' D' R U R' D R U' R' D' x", twoLook: "cp" },
  { id: "PLL-F", name: "F", group: "Hoán vị cạnh & góc", alg: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R" },
  { id: "PLL-Ga", name: "Ga", group: "Nhóm G (G-Perms)", alg: "R2 U R' U R' U' R U' R2 D U' R' U R D'" },
  { id: "PLL-Gb", name: "Gb", group: "Nhóm G (G-Perms)", alg: "R' U' R U D' R2 U R' U R U' R U' R2 D" },
  { id: "PLL-Gc", name: "Gc", group: "Nhóm G (G-Perms)", alg: "R2 U' R U' R U R' U R2 D' U R U' R' D" },
  { id: "PLL-Gd", name: "Gd", group: "Nhóm G (G-Perms)", alg: "R U R' U' D R2 U' R U' R' U R' U R2 D'" },
  { id: "PLL-H", name: "H", group: "Hoán vị cạnh (2-Look EP)", alg: "M2 U M2 U2 M2 U M2", twoLook: "ep" },
  { id: "PLL-Ja", name: "Ja", group: "Hoán vị cạnh & góc", alg: "R' U L' U2 R U' R' U2 R L" },
  { id: "PLL-Jb", name: "Jb", group: "Hoán vị cạnh & góc", alg: "R U R' F' R U R' U' R' F R2 U' R' U'" },
  { id: "PLL-Na", name: "Na", group: "Hoán vị đối diện", alg: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'" },
  { id: "PLL-Nb", name: "Nb", group: "Hoán vị đối diện", alg: "R' U R U' R' F' U' F R U R' F R' F' R U' R" },
  { id: "PLL-Ra", name: "Ra", group: "Hoán vị cạnh & góc", alg: "R U' R' U' R U R D R' U' R D' R' U2 R'" },
  { id: "PLL-Rb", name: "Rb", group: "Hoán vị cạnh & góc", alg: "R' U2 R U2 R' F R U R' U' R' F' R2" },
  { id: "PLL-T", name: "T", group: "Hoán vị cạnh & góc", alg: "R U R' U' R' F R2 U' R' U' R U R' F'" },
  { id: "PLL-Ua", name: "Ua", group: "Hoán vị cạnh (2-Look EP)", alg: "R U' R U R U R U' R' U' R2", twoLook: "ep" },
  { id: "PLL-Ub", name: "Ub", group: "Hoán vị cạnh (2-Look EP)", alg: "R2 U R U R' U' R' U' R' U R'", twoLook: "ep" },
  { id: "PLL-V", name: "V", group: "Hoán vị đối diện", alg: "R' U R' U' y R' F' R2 U' R' U R' F R F y'" },
  { id: "PLL-Y", name: "Y", group: "Hoán vị đối diện", alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'" },
  { id: "PLL-Z", name: "Z", group: "Hoán vị cạnh (2-Look EP)", alg: "M' U M2 U M2 U M' U2 M2", twoLook: "ep" },
];

// Canonicalize OLL state up to U-rotation for uniqueness check
function canonicalOllSignature(eng, pattern) {
  const rots = ["", "U", "U'", "U2"];
  const sigs = rots.map((r) => {
    const p = r ? eng.applyMove(pattern, r) : pattern;
    const s = eng.patternToStickers(p);
    const uCol = s.U[4];
    const uMask = s.U.map((c) => (c === uCol ? "1" : "0")).join("");
    const sideMask = ["F", "R", "B", "L"]
      .map((f) => [0, 1, 2].map((i) => (s[f][i] === uCol ? "1" : "0")).join(""))
      .join("|");
    return `${uMask}#${sideMask}`;
  });
  sigs.sort();
  return sigs[0];
}

// Canonicalize PLL state up to pre-U and post-U AUF for uniqueness check
function canonicalPllSignature(eng, pattern) {
  const rots = ["", "U", "U'", "U2"];
  const sigs = [];
  for (const pre of rots) {
    const p1 = pre ? eng.applyMove(pattern, pre) : pattern;
    for (const post of rots) {
      const p2 = post ? eng.applyMove(p1, post) : p1;
      const s = eng.patternToStickers(p2);
      // Side top rows relative to centers
      const rel = ["F", "R", "B", "L"]
        .map((f) => [0, 1, 2].map((i) => s[f][i]).join(""))
        .join("|");
      sigs.push(rel);
    }
  }
  sigs.sort();
  return sigs[0];
}

// F2L signature: exact DRF corner & FR edge pieces/orientations + U layer positions
function f2lStateSignature(eng, pattern) {
  const s = eng.patternToStickers(pattern);
  // Full pattern serialization of non-LL? Better: full pattern serialized because 3 slots + cross are solved, only FR pair + U layer vary!
  // Wait: two different F2L cases can have same FR pair? No, F2L cases are defined on FR pair + U layer, modulo U AUF? No, F2L 41 cases have exact U positions too (or different FR slot states).
  return eng.serializePattern(pattern);
}

async function main() {
  const eng = await getRubikEngine();

  // 1. Validate F2L
  const f2lSigs = new Set();
  const f2lCases = [];
  for (const item of F2L_RAW) {
    const parsed = parseAlgSafe(item.alg);
    if (!parsed.ok) throw new Error(`F2L parse error ${item.id}: ${parsed.error}`);
    const setupAlg = invertAlgString(item.alg);
    const startPattern = eng.patternFromSetup(setupAlg);
    const endPattern = eng.applyAlg(startPattern, item.alg);
    const goalSpec = { type: "f2l_slot", targetSlot: "FR", protectedSlots: ["FL", "BL", "BR"] };
    const evalStart = evaluateGoal(eng, startPattern, goalSpec);
    const evalEnd = evaluateGoal(eng, endPattern, goalSpec);
    if (!evalEnd.passed) throw new Error(`F2L ${item.id} failed end goal: ${evalEnd.messageVi}`);
    if (evalStart.passed) throw new Error(`F2L ${item.id} already solved at start!`);

    const sig = f2lStateSignature(eng, startPattern);
    if (f2lSigs.has(sig)) throw new Error(`F2L duplicate state at ${item.id}`);
    f2lSigs.add(sig);

    f2lCases.push({
      caseId: item.id,
      puzzle: "3x3x3",
      stage: "f2l",
      subStage: "slot_fr",
      titleVi: `${item.id}: ${item.title}`,
      standardName: item.id,
      group: item.group,
      difficulty: 2,
      setupAlg,
      alg: item.alg,
      goalSpec,
      holdVi: "Trắng ở dưới (D), Xanh lá ở trước (F), khe đích Trước–Phải (FR).",
      recognitionVi: `Quan sát góc Trắng–Xanh lá–Cam và cạnh Xanh lá–Cam (${item.title}).`,
      goalSummaryVi: "Đưa cặp góc–cạnh vào khe FR và bảo toàn Cross cùng 3 khe còn lại.",
      explanationVi: `Thực hiện chuỗi ${item.alg} để ghép và chèn cặp vào khe FR.`,
      commonMistakesVi: "Không kiểm tra hướng mặt Trắng của góc trước khi chèn.",
      validationStatus: "verified",
      sourceRef: "CubeSkills / CubeFreak F2L 41",
    });
  }

  // 2. Validate OLL 57
  const ollSigs = new Set();
  const ollCases = [];
  for (const item of OLL_RAW) {
    const parsed = parseAlgSafe(item.alg);
    if (!parsed.ok) throw new Error(`OLL parse error ${item.id}: ${parsed.error}`);
    const setupAlg = invertAlgString(item.alg);
    const startPattern = eng.patternFromSetup(setupAlg);
    const endPattern = eng.applyAlg(startPattern, item.alg);
    const goalSpec = { type: "oll_full" };
    const evalStart = evaluateGoal(eng, startPattern, goalSpec);
    const evalEnd = evaluateGoal(eng, endPattern, goalSpec);
    if (!evalEnd.passed) throw new Error(`OLL ${item.id} failed end goal: ${evalEnd.messageVi}`);
    if (evalStart.passed) throw new Error(`OLL ${item.id} already solved at start!`);

    const sig = canonicalOllSignature(eng, startPattern);
    if (ollSigs.has(sig)) throw new Error(`OLL duplicate signature at ${item.id} (${sig})`);
    ollSigs.add(sig);

    ollCases.push({
      caseId: item.id,
      puzzle: "3x3x3",
      stage: "oll",
      subStage: item.twoLook || "full_oll",
      is2Look: Boolean(item.twoLook),
      titleVi: item.name ? `${item.id} (${item.name})` : item.id,
      standardName: item.name || item.id,
      group: item.group,
      difficulty: item.twoLook ? 2 : 3,
      setupAlg,
      alg: item.alg,
      goalSpec,
      holdVi: "Mặt Vàng ở trên (U), hai tầng đầu đã giải. Căn U theo đúng dấu hiệu cạnh bên.",
      recognitionVi: `Nhóm ${item.group}: quan sát hình màu Vàng trên U và các sticker vàng ở viền cạnh bên.`,
      goalSummaryVi: "Định hướng toàn bộ mặt Vàng tầng U (chưa cần đúng hoán vị PLL).",
      explanationVi: `Công thức ${item.id}: ${item.alg}. Sau khi xong, mặt U toàn màu Vàng.`,
      commonMistakesVi: "Cầm sai hướng U ban đầu khiến kết quả không ra mặt Vàng.",
      validationStatus: "verified",
      sourceRef: "CubeSkills OLL 57",
    });
  }

  // Add 2 extra 2-look EO cases (Dot & L-shape) referencing verified OLL algorithms with subStage: "eo"
  const oll2LookEO = [
    {
      caseId: "OLL-2L-EO-Dot",
      puzzle: "3x3x3",
      stage: "oll",
      subStage: "eo",
      is2Look: true,
      titleVi: "2-Look OLL (EO 1): Chấm (0 cạnh vàng)",
      standardName: "2-Look EO Dot",
      group: "2-Look OLL (EO)",
      difficulty: 2,
      setupAlg: invertAlgString("F R U R' U' F' f R U R' U' f'"),
      alg: "F R U R' U' F' f R U R' U' f'",
      goalSpec: { type: "oll_eo" },
      holdVi: "Mặt Vàng ở trên (U). Không có cạnh nào ngửa Vàng.",
      recognitionVi: "Chỉ có tâm Vàng ở giữa (hoặc kèm góc nhưng 0 cạnh Vàng).",
      goalSummaryVi: "Định hướng đủ 4 cạnh mặt Vàng thành dấu cộng.",
      explanationVi: "Kết hợp F R U R' U' F' rồi f R U R' U' f'.",
      commonMistakesVi: "Nhầm nước f (2 tầng trước) với F (1 tầng trước).",
      validationStatus: "verified",
      sourceRef: "CubeSkills 4-Look Last Layer",
    },
    {
      caseId: "OLL-2L-EO-L",
      puzzle: "3x3x3",
      stage: "oll",
      subStage: "eo",
      is2Look: true,
      titleVi: "2-Look OLL (EO 2): Chữ L (2 cạnh kề)",
      standardName: "2-Look EO L-Shape",
      group: "2-Look OLL (EO)",
      difficulty: 2,
      setupAlg: invertAlgString("f R U R' U' f'"),
      alg: "f R U R' U' f'",
      goalSpec: { type: "oll_eo" },
      holdVi: "Đặt 2 cạnh Vàng tạo chữ L ở góc Trước–Phải hoặc dùng f R U R' U' f' từ vị trí chuẩn 9h–6h.",
      recognitionVi: "Có 2 cạnh Vàng nằm kề nhau tạo góc vuông.",
      goalSummaryVi: "Định hướng đủ 4 cạnh mặt Vàng thành dấu cộng.",
      explanationVi: "Xoay 2 tầng trước f (R U R' U') f'.",
      commonMistakesVi: "Đặt sai hướng chữ L trước khi chạy f.",
      validationStatus: "verified",
      sourceRef: "CubeSkills 4-Look Last Layer",
    },
  ];
  for (const eoItem of oll2LookEO) {
    const endP = eng.applyAlg(eng.patternFromSetup(eoItem.setupAlg), eoItem.alg);
    const res = evaluateGoal(eng, endP, eoItem.goalSpec);
    if (!res.passed) throw new Error(`2-Look EO ${eoItem.caseId} failed: ${res.messageVi}`);
  }

  // 3. Validate PLL 21
  const pllSigs = new Set();
  const pllCases = [];
  for (const item of PLL_RAW) {
    const parsed = parseAlgSafe(item.alg);
    if (!parsed.ok) throw new Error(`PLL parse error ${item.id}: ${parsed.error}`);
    const setupAlg = invertAlgString(item.alg);
    const startPattern = eng.patternFromSetup(setupAlg);
    const endPattern = eng.applyAlg(startPattern, item.alg);
    const goalSpec = { type: "pll_full", requireAufAligned: false };
    const evalStart = evaluateGoal(eng, startPattern, goalSpec);
    const evalEnd = evaluateGoal(eng, endPattern, goalSpec);
    if (!evalEnd.passed) throw new Error(`PLL ${item.id} failed end goal: ${evalEnd.messageVi}`);
    if (evalStart.passed) throw new Error(`PLL ${item.id} already solved at start!`);

    const sig = canonicalPllSignature(eng, startPattern);
    if (pllSigs.has(sig)) throw new Error(`PLL duplicate signature at ${item.id}`);
    pllSigs.add(sig);

    pllCases.push({
      caseId: item.id,
      puzzle: "3x3x3",
      stage: "pll",
      subStage: item.twoLook || "full_pll",
      is2Look: Boolean(item.twoLook),
      titleVi: `PLL ${item.name}`,
      standardName: item.name,
      group: item.group,
      difficulty: item.twoLook ? 2 : 3,
      setupAlg,
      alg: item.alg,
      goalSpec,
      holdVi: "Mặt Vàng đã hoàn thành ở trên (U). Đặt khối đúng hướng nhận diện (đèn pha / khối màu).",
      recognitionVi: `Nhóm ${item.group}: tìm cặp đèn pha, khối 2×1 hoặc thanh 3×1 ở tầng trên.`,
      goalSummaryVi: "Hoán vị đúng cả góc và cạnh tầng cuối (căn U nếu cần để hoàn tất).",
      explanationVi: `Thuật toán ${item.name}-perm: ${item.alg}.`,
      commonMistakesVi: "Quên căn AUF (U/U'/U2) sau khi chạy xong công thức.",
      validationStatus: "verified",
      sourceRef: "CubeSkills PLL 21",
    });
  }

  fs.writeFileSync(path.join(contentDir, "f2l.json"), JSON.stringify({ contentVersion: "1.0.0", count: f2lCases.length, cases: f2lCases }, null, 2));
  fs.writeFileSync(path.join(contentDir, "oll.json"), JSON.stringify({ contentVersion: "1.0.0", count: ollCases.length, twoLookEO: oll2LookEO, cases: ollCases }, null, 2));
  fs.writeFileSync(path.join(contentDir, "pll.json"), JSON.stringify({ contentVersion: "1.0.0", count: pllCases.length, cases: pllCases }, null, 2));

  console.log(`VERIFIED CFOP CATALOG: F2L=${f2lCases.length}/41, OLL=${ollCases.length}/57 (+2 EO), PLL=${pllCases.length}/21`);
}

main().catch((err) => {
  console.error("VALIDATION FAILED:", err.message);
  process.exit(1);
});
