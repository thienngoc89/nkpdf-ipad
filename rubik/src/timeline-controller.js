import { parseAlgSafe } from "./engine-adapter.js";

export const VALID_SPEEDS = [0.25, 0.5, 1, 1.5, 2];

export class TimelineController {
  constructor(engine, callbacks = {}) {
    this.engine = engine;
    this.callbacks = callbacks;
    this.revision = 0;
    this.mode = "lesson"; // "lesson" | "free" | "practice"
    this.setupAlg = "";
    this.initialPattern = engine.baseSolved;
    this.moves = [];
    this.stepIndex = 0;
    this.snapshots = [this.initialPattern];
    this.playing = false;
    this.speed = 1;
    this.loop = false;
    this.reducedMotion = false;
    this._timerId = null;

    // Free mode undo/redo
    this.undoStack = [];
    this.redoStack = [];
    this.freeMoves = [];
    this.freePattern = engine.baseSolved;
  }

  _clearTimer() {
    if (this._timerId !== null) {
      clearTimeout(this._timerId);
      this._timerId = null;
    }
  }

  _notify(meta = {}) {
    if (typeof this.callbacks.onStateChange === "function") {
      this.callbacks.onStateChange(this.getSnapshot(), meta);
    }
  }

  getCurrentPattern() {
    if (this.mode === "free") return this.freePattern;
    return this.snapshots[this.stepIndex] || this.initialPattern;
  }

  getSnapshot() {
    return {
      revision: this.revision,
      mode: this.mode,
      setupAlg: this.setupAlg,
      moves: this.moves.slice(),
      stepIndex: this.stepIndex,
      totalSteps: this.moves.length,
      playing: this.playing,
      speed: this.speed,
      loop: this.loop,
      pattern: this.getCurrentPattern(),
      freeMoves: this.freeMoves.slice(),
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
    };
  }

  loadSequence({ mode = "lesson", setupAlg = "", alg = "", startStep = 0 } = {}) {
    this._clearTimer();
    this.playing = false;
    this.revision += 1;
    this.mode = mode;
    this.setupAlg = setupAlg || "";
    this.initialPattern = this.engine.patternFromSetup(this.setupAlg);

    const parsed = parseAlgSafe(alg || "");
    this.moves = parsed.ok ? parsed.expandedTokens : [];

    // Precompute exact discrete snapshots for O(1) seek/back/forward
    this.snapshots = [this.initialPattern];
    let cur = this.initialPattern;
    for (const m of this.moves) {
      cur = this.engine.applyMove(cur, m);
      this.snapshots.push(cur);
    }

    this.stepIndex = Math.max(0, Math.min(startStep, this.moves.length));
    this._notify({ reason: "load" });
  }

  enterFreeMode(initialPattern = null) {
    this._clearTimer();
    this.playing = false;
    this.revision += 1;
    this.mode = "free";
    this.freePattern = initialPattern || this.engine.baseSolved;
    this.undoStack = [];
    this.redoStack = [];
    this.freeMoves = [];
    this._notify({ reason: "free-init" });
  }

  resetToSolved() {
    this.enterFreeMode(this.engine.baseSolved);
  }

  resetLesson() {
    this._clearTimer();
    this.playing = false;
    this.revision += 1;
    if (this.mode === "free") {
      this.enterFreeMode(this.initialPattern);
    } else {
      this.stepIndex = 0;
      this._notify({ reason: "reset" });
    }
  }

  setSpeed(nextSpeed) {
    if (VALID_SPEEDS.includes(nextSpeed)) {
      this.speed = nextSpeed;
      this._notify({ reason: "speed" });
    }
  }

  setLoop(enabled) {
    this.loop = Boolean(enabled);
    this._notify({ reason: "loop" });
  }

  seekTo(k) {
    if (this.mode === "free") return;
    this._clearTimer();
    this.playing = false;
    this.revision += 1;
    this.stepIndex = Math.max(0, Math.min(k, this.moves.length));
    this._notify({ reason: "seek" });
  }

  stepForward() {
    if (this.mode === "free") return false;
    this._clearTimer();
    this.playing = false;
    this.revision += 1;
    if (this.stepIndex >= this.moves.length) return false;
    const move = this.moves[this.stepIndex];
    this.stepIndex += 1;
    this._notify({ reason: "step-forward", animateMove: move });
    return true;
  }

  stepBackward() {
    if (this.mode === "free") return false;
    this._clearTimer();
    this.playing = false;
    this.revision += 1;
    if (this.stepIndex <= 0) return false;
    this.stepIndex -= 1;
    this._notify({ reason: "step-backward" });
    return true;
  }

  pause() {
    if (!this.playing) return;
    this._clearTimer();
    this.playing = false;
    this.revision += 1;
    this._notify({ reason: "pause" });
  }

  play() {
    if (this.mode === "free" || this.moves.length === 0) return;
    if (this.playing) return; // Prevent duplicate playback loops (T04)

    if (this.stepIndex >= this.moves.length) {
      this.stepIndex = 0;
      this._notify({ reason: "loop-restart" });
    }

    this.playing = true;
    const activeRevision = this.revision;
    this._notify({ reason: "play-start" });

    const scheduleNext = () => {
      if (!this.playing || this.revision !== activeRevision) return;
      if (this.stepIndex >= this.moves.length) {
        if (this.loop) {
          this.stepIndex = 0;
          this._notify({ reason: "loop-restart" });
          const pauseMs = this.reducedMotion ? 120 : Math.round(450 / this.speed);
          this._timerId = setTimeout(scheduleNext, pauseMs);
        } else {
          this.playing = false;
          this._notify({ reason: "play-end" });
        }
        return;
      }

      const move = this.moves[this.stepIndex];
      this.stepIndex += 1;
      this._notify({ reason: "play-step", animateMove: move });

      const stepMs = this.reducedMotion ? 90 : Math.round(620 / this.speed);
      this._timerId = setTimeout(scheduleNext, stepMs);
    };

    const initialDelay = this.reducedMotion ? 40 : 80;
    this._timerId = setTimeout(scheduleNext, initialDelay);
  }

  togglePlay() {
    if (this.playing) this.pause();
    else this.play();
  }

  applyManualMove(moveStr) {
    // Stop playback cleanly at valid boundary if playing
    if (this.playing) {
      this.pause();
    }
    const parsed = parseAlgSafe(moveStr);
    if (!parsed.ok || parsed.expandedTokens.length === 0) return false;

    if (this.mode !== "free") {
      // Switch to free/practice tracking from current pattern
      this.undoStack.push({
        pattern: this.freePattern,
        movesLen: this.freeMoves.length,
      });
    } else {
      this.undoStack.push({
        pattern: this.freePattern,
        movesLen: this.freeMoves.length,
      });
    }
    this.redoStack = [];
    for (const tok of parsed.expandedTokens) {
      this.freePattern = this.engine.applyMove(this.freePattern, tok);
      this.freeMoves.push(tok);
    }
    this._notify({ reason: "manual-move", animateMove: parsed.expandedTokens[parsed.expandedTokens.length - 1] });
    return true;
  }

  undo() {
    if (this.undoStack.length === 0) return false;
    const prev = this.undoStack.pop();
    this.redoStack.push({
      pattern: this.freePattern,
      moves: this.freeMoves.slice(),
    });
    this.freePattern = prev.pattern;
    this.freeMoves = this.freeMoves.slice(0, prev.movesLen);
    this._notify({ reason: "undo" });
    return true;
  }

  redo() {
    if (this.redoStack.length === 0) return false;
    const next = this.redoStack.pop();
    this.undoStack.push({
      pattern: this.freePattern,
      movesLen: this.freeMoves.length,
    });
    this.freePattern = next.pattern;
    this.freeMoves = next.moves;
    this._notify({ reason: "redo" });
    return true;
  }
}
