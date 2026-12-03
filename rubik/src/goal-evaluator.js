import { FACE_NAMES } from "./engine-adapter.js";

const SIDE_FACES = ["F", "R", "B", "L"];

const SLOT_DEFS = {
  FR: {
    dIdx: 2, fCornerIdx: 8, rCornerIdx: 6,
    fEdgeIdx: 5, rEdgeIdx: 3,
    fSide: "F", rSide: "R",
  },
  FL: {
    dIdx: 0, fCornerIdx: 6, rCornerIdx: 8,
    fEdgeIdx: 3, rEdgeIdx: 5,
    fSide: "F", rSide: "L",
  },
  BR: {
    dIdx: 8, fCornerIdx: 6, rCornerIdx: 8,
    fEdgeIdx: 3, rEdgeIdx: 5,
    fSide: "B", rSide: "R",
  },
  BL: {
    dIdx: 6, fCornerIdx: 8, rCornerIdx: 6,
    fEdgeIdx: 5, rEdgeIdx: 3,
    fSide: "B", rSide: "L",
  },
};

const CROSS_EDGE_CHECK = [
  { face: "F", dIdx: 1, sideIdx: 7 },
  { face: "R", dIdx: 5, sideIdx: 7 },
  { face: "B", dIdx: 7, sideIdx: 7 },
  { face: "L", dIdx: 3, sideIdx: 7 },
];

export function checkCross(stickers) {
  const dCenter = stickers.D[4];
  const dOk = CROSS_EDGE_CHECK.every((e) => stickers.D[e.dIdx] === dCenter);
  const badSides = [];
  for (const e of CROSS_EDGE_CHECK) {
    if (stickers.D[e.dIdx] !== dCenter || stickers[e.face][e.sideIdx] !== stickers[e.face][4]) {
      badSides.push(e.face);
    }
  }
  if (badSides.length === 0) {
    return { ok: true, code: "ok", messageVi: "Dấu cộng đáy và các tâm bên đã khớp." };
  }
  if (dOk) {
    return {
      ok: false,
      code: "cross_side_mismatch",
      badSides,
      messageVi: `Đã có hình dấu cộng ở đáy, nhưng cạnh mặt ${badSides.join(", ")} chưa khớp tâm bên.`,
    };
  }
  return {
    ok: false,
    code: "cross_incomplete",
    badSides,
    messageVi: `Dấu cộng đáy chưa hoàn thành (còn thiếu/sai ở mặt ${badSides.join(", ")}).`,
  };
}

export function checkBottomCorners(stickers) {
  const cross = checkCross(stickers);
  if (!cross.ok) return cross;
  const dCenter = stickers.D[4];
  for (const i of [0, 2, 6, 8]) {
    if (stickers.D[i] !== dCenter) {
      return { ok: false, code: "d_corners_incomplete", messageVi: "Các góc tầng đáy chưa hoàn thành." };
    }
  }
  for (const f of SIDE_FACES) {
    const c = stickers[f][4];
    if (stickers[f][6] !== c || stickers[f][8] !== c) {
      return { ok: false, code: "d_corners_side_mismatch", messageVi: `Góc tầng đáy ở mặt ${f} chưa khớp màu tâm.` };
    }
  }
  return { ok: true, code: "ok", messageVi: "Tầng đáy (tầng 1) đã hoàn thành." };
}

export function checkF2LSlot(stickers, slotName) {
  const def = SLOT_DEFS[slotName];
  if (!def) return { ok: false, code: "invalid_slot", messageVi: `Khe không hợp lệ: ${slotName}` };
  const dCenter = stickers.D[4];
  const fCenter = stickers[def.fSide][4];
  const rCenter = stickers[def.rSide][4];

  const cornerOk =
    stickers.D[def.dIdx] === dCenter &&
    stickers[def.fSide][def.fCornerIdx] === fCenter &&
    stickers[def.rSide][def.rCornerIdx] === rCenter;

  const edgeOk =
    stickers[def.fSide][def.fEdgeIdx] === fCenter &&
    stickers[def.rSide][def.rEdgeIdx] === rCenter;

  return {
    ok: cornerOk && edgeOk,
    cornerOk,
    edgeOk,
  };
}

export function checkF2LAll(stickers) {
  const dCheck = checkBottomCorners(stickers);
  if (!dCheck.ok) return dCheck;
  for (const f of SIDE_FACES) {
    const c = stickers[f][4];
    if (stickers[f][3] !== c || stickers[f][5] !== c) {
      return { ok: false, code: "f2l_middle_incomplete", messageVi: `Tầng giữa ở mặt ${f} chưa khớp.` };
    }
  }
  return { ok: true, code: "ok", messageVi: "Hai tầng đầu (F2L) đã hoàn thành." };
}

export function checkOLL_EO(stickers) {
  const f2l = checkF2LAll(stickers);
  if (!f2l.ok) return f2l;
  const uCenter = stickers.U[4];
  const eoOk = [1, 3, 5, 7].every((i) => stickers.U[i] === uCenter);
  if (!eoOk) {
    return { ok: false, code: "eo_incomplete", messageVi: "Chưa định hướng đủ 4 cạnh mặt trên (chưa thành dấu cộng vàng)." };
  }
  return { ok: true, code: "ok", messageVi: "Đã định hướng xong 4 cạnh mặt trên (dấu cộng vàng)." };
}

export function checkOLL_Full(stickers) {
  const f2l = checkF2LAll(stickers);
  if (!f2l.ok) return f2l;
  const uCenter = stickers.U[4];
  const uOk = stickers.U.every((c) => c === uCenter);
  if (!uOk) {
    return { ok: false, code: "oll_incomplete", messageVi: "Mặt trên chưa đồng nhất màu." };
  }
  return { ok: true, code: "ok", messageVi: "Mặt vàng đã hoàn thành. Tiếp theo là hoán vị tầng cuối." };
}

export function checkPLL_CP(engine, pattern) {
  const stickers = engine.patternToStickers(pattern);
  const oll = checkOLL_Full(stickers);
  if (!oll.ok) return oll;

  const aufMoves = ["", "U", "U'", "U2"];
  for (const auf of aufMoves) {
    const p2 = auf ? engine.applyMove(pattern, auf) : pattern;
    const s2 = engine.patternToStickers(p2);
    const cornersMatch = SIDE_FACES.every((f) => s2[f][0] === s2[f][4] && s2[f][2] === s2[f][4]);
    if (cornersMatch) {
      return {
        ok: true,
        aufMove: auf,
        messageVi: auf
          ? `Các góc tầng trên đã đúng vị trí tương đối (căn ${auf} để khớp tâm).`
          : "Các góc tầng trên đã đúng vị trí.",
      };
    }
  }
  return { ok: false, code: "cp_incomplete", messageVi: "Các góc tầng cuối chưa đúng vị trí hoán vị." };
}

export function checkPLL_Full(engine, pattern, requireAufAligned = false) {
  const stickers = engine.patternToStickers(pattern);
  const oll = checkOLL_Full(stickers);
  if (!oll.ok) return oll;

  const aufMoves = ["", "U", "U'", "U2"];
  for (const auf of aufMoves) {
    const p2 = auf ? engine.applyMove(pattern, auf) : pattern;
    if (engine.isSolved(p2)) {
      if (auf && requireAufAligned) {
        return {
          ok: false,
          needsAuf: true,
          aufMove: auf,
          code: "needs_auf",
          messageVi: `Các viên đã đúng vị trí tương đối; còn căn tầng trên (${auf}).`,
        };
      }
      return {
        ok: true,
        needsAuf: Boolean(auf),
        aufMove: auf,
        code: auf ? "pll_needs_auf" : "solved",
        messageVi: auf
          ? `Các viên đã đúng vị trí tương đối; còn căn tầng trên (${auf}).`
          : "Hoàn thành! Khối Rubik đã được giải đúng cả sáu mặt.",
      };
    }
  }
  return { ok: false, code: "pll_incomplete", messageVi: "Tầng cuối chưa hoàn thành hoán vị (PLL)." };
}

/**
 * Whitelisted declarative goal evaluator.
 * @param {object} engine
 * @param {object} pattern - KPattern
 * @param {object} goalSpec - { type, targetSlot?, protectedSlots?, requireAufAligned? }
 */
export function evaluateGoal(engine, pattern, goalSpec) {
  if (!goalSpec || typeof goalSpec.type !== "string") {
    return { passed: false, messageVi: "Chưa cấu hình tiêu chí chấm mục tiêu." };
  }
  const stickers = engine.patternToStickers(pattern);

  switch (goalSpec.type) {
    case "cross_white":
    case "lbl_step1_cross": {
      const res = checkCross(stickers);
      return { passed: res.ok, ...res };
    }
    case "lbl_step2_corners": {
      const res = checkBottomCorners(stickers);
      return { passed: res.ok, ...res };
    }
    case "f2l_slot": {
      const slot = goalSpec.targetSlot || "FR";
      const slotRes = checkF2LSlot(stickers, slot);
      const crossRes = checkCross(stickers);
      if (slotRes.ok && !crossRes.ok) {
        return {
          passed: false,
          code: "protected_cross_broken",
          messageVi: "Cặp đã vào đúng khe, nhưng một cạnh dấu cộng chưa khớp.",
        };
      }
      const prot = goalSpec.protectedSlots || [];
      for (const ps of prot) {
        if (!checkF2LSlot(stickers, ps).ok) {
          return {
            passed: false,
            code: "protected_slot_broken",
            messageVi: `Khe ${slot} đã xong nhưng khe ${ps} đã giải trước đó bị phá.`,
          };
        }
      }
      if (!slotRes.ok) {
        return {
          passed: false,
          code: "slot_incomplete",
          messageVi: `Khe ${slot} chưa hoàn thành đúng góc và cạnh.`,
        };
      }
      return { passed: true, code: "ok", messageVi: `Hoàn thành khe ${slot} và bảo toàn Cross!` };
    }
    case "lbl_step3_middle":
    case "f2l_all": {
      const res = checkF2LAll(stickers);
      return { passed: res.ok, ...res };
    }
    case "lbl_step4_yellow_cross":
    case "oll_eo": {
      const res = checkOLL_EO(stickers);
      return { passed: res.ok, ...res };
    }
    case "lbl_step5_yellow_face":
    case "oll_co":
    case "oll_full": {
      const res = checkOLL_Full(stickers);
      return { passed: res.ok, ...res };
    }
    case "lbl_step6_corners":
    case "pll_cp": {
      const res = checkPLL_CP(engine, pattern);
      return { passed: res.ok, ...res };
    }
    case "lbl_step7_edges":
    case "pll_ep":
    case "pll_full": {
      const res = checkPLL_Full(engine, pattern, Boolean(goalSpec.requireAufAligned));
      return { passed: res.ok, ...res };
    }
    case "solved": {
      const ok = engine.isSolved(pattern);
      return {
        passed: ok,
        code: ok ? "solved" : "not_solved",
        messageVi: ok ? "Hoàn thành! Khối Rubik đã giải đúng cả 6 mặt." : "Khối chưa giải xong.",
      };
    }
    default:
      return { passed: false, messageVi: `Loại mục tiêu chưa được hỗ trợ: ${goalSpec.type}` };
  }
}
