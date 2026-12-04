/**
 * NKPdf Kinematics Lab — Shared FPS-Independent Time Controller
 * Supports Play/Pause/Reset, Step Forward/Backward, Speed 0.25x..4x, Scrubber, and Pause-at-Event.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinematicsTime = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  const SPEED_PRESETS = [0.25, 0.5, 1, 2, 4];

  function createDefaultTimeCtrl(tMax = 10, speed = 0.5) {
    return {
      t: 0,
      tMax: Math.max(0.5, Core.safeNum(tMax, 10)),
      speed: SPEED_PRESETS.includes(speed) ? speed : 0.5,
      pauseAtEvents: true,
      showTrail: true,
      strobeDt: 1.0
    };
  }

  function validateTimeCtrl(raw, fallbackTMax = 10) {
    const tc = { ...createDefaultTimeCtrl(fallbackTMax), ...(raw || {}) };
    tc.tMax = Math.max(0.2, Core.safeNum(tc.tMax, fallbackTMax));
    tc.t = Core.clamp(Core.safeNum(tc.t, 0), 0, tc.tMax);
    tc.speed = SPEED_PRESETS.includes(tc.speed) ? tc.speed : 0.5;
    tc.pauseAtEvents = tc.pauseAtEvents !== false;
    tc.showTrail = tc.showTrail !== false;
    tc.strobeDt = Core.clamp(Core.safeNum(tc.strobeDt, 1.0), 0.1, 10);
    return tc;
  }

  function syncFromObj(obj) {
    const raw = obj && obj.timeCtrl ? { ...obj.timeCtrl } : {};
    if (obj && typeof obj.tMax === 'number' && Number.isFinite(obj.tMax) && obj.tMax > 0.1) raw.tMax = obj.tMax;
    if (obj && typeof obj.time === 'number' && Number.isFinite(obj.time) && (raw.t == null || Math.abs(obj.time - raw.t) > 1e-9)) raw.t = obj.time;
    if (obj && typeof obj.playSpeed === 'number' && SPEED_PRESETS.includes(obj.playSpeed)) raw.speed = obj.playSpeed;
    if (obj && typeof obj.pauseAtEvents === 'boolean') raw.pauseAtEvents = obj.pauseAtEvents;
    const tcData = validateTimeCtrl(raw, raw.tMax || 10);
    if (obj) {
      if (obj.timeCtrl && typeof obj.timeCtrl === 'object') {
        Object.assign(obj.timeCtrl, tcData);
      } else {
        obj.timeCtrl = tcData;
      }
      obj.time = obj.timeCtrl.t;
      obj.tMax = obj.timeCtrl.tMax;
      obj.playSpeed = obj.timeCtrl.speed;
      obj.pauseAtEvents = obj.timeCtrl.pauseAtEvents;
      return obj.timeCtrl;
    }
    return tcData;
  }

  function writeBack(obj, tc) {
    if (!obj) return;
    if (obj.timeCtrl && typeof obj.timeCtrl === 'object' && obj.timeCtrl !== tc) {
      Object.assign(obj.timeCtrl, tc);
    } else {
      obj.timeCtrl = tc;
    }
    obj.time = tc.t;
    obj.tMax = tc.tMax;
    obj.playSpeed = tc.speed;
    obj.pauseAtEvents = tc.pauseAtEvents;
  }

  function extractEventTimes(eventsOpt) {
    if (!Array.isArray(eventsOpt)) return [];
    return eventsOpt
      .map((e) => (typeof e === 'number' ? e : (e && typeof e.t === 'number' ? e.t : NaN)))
      .filter((v) => Number.isFinite(v))
      .sort((a, b) => a - b);
  }

  /**
   * Advance simulation time strictly using wall-clock dt (FPS-independent).
   * Optionally snaps & pauses cleanly at the next critical event timestamp (meeting / stop / reversal / landing).
   */
  function stepTime(obj, dtSec, eventTimesOpt) {
    if (!obj || !obj.isRunning) return false;
    const tc = syncFromObj(obj);
    const safeDt = Math.min(0.05, Math.max(0, Core.safeNum(dtSec, 0)));
    const prevT = tc.t;
    let nextT = prevT + safeDt * tc.speed;
    const evs = extractEventTimes(eventTimesOpt);

    if (tc.pauseAtEvents && evs.length > 0) {
      for (const et of evs) {
        if (et > prevT + 1e-4 && et <= nextT + 1e-6) {
          tc.t = Core.clamp(et, 0, tc.tMax);
          obj.isRunning = false;
          obj._pausedEventTime = et;
          writeBack(obj, tc);
          return true;
        }
      }
    }

    if (nextT >= tc.tMax - 1e-6) {
      tc.t = tc.tMax;
      obj.isRunning = false;
      writeBack(obj, tc);
      return true;
    }

    tc.t = nextT;
    writeBack(obj, tc);
    return true;
  }

  function stepObject(obj, dtSec, eventsOpt) {
    const stepped = stepTime(obj, dtSec, eventsOpt);
    return { stepped, stillRunning: Boolean(obj && obj.isRunning), t: obj ? obj.time : 0 };
  }

  function scrubTo(obj, targetT) {
    if (!obj) return;
    const tc = syncFromObj(obj);
    tc.t = Core.clamp(Core.safeNum(targetT, 0), 0, tc.tMax);
    obj.isRunning = false;
    writeBack(obj, tc);
  }

  function nudgeStep(obj, deltaSec) {
    if (!obj) return;
    const tc = syncFromObj(obj);
    tc.t = Core.clamp(tc.t + Core.safeNum(deltaSec, 0.2), 0, tc.tMax);
    obj.isRunning = false;
    writeBack(obj, tc);
  }

  function resetTime(obj) {
    if (!obj) return;
    const tc = syncFromObj(obj);
    tc.t = 0;
    obj.isRunning = false;
    obj._pausedEventTime = null;
    writeBack(obj, tc);
  }

  return {
    SPEED_PRESETS,
    createDefaultTimeCtrl,
    validateTimeCtrl,
    syncFromObj,
    stepTime,
    stepObject,
    scrubTo,
    nudgeStep,
    resetTime
  };
});
