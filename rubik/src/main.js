import {
  getRubikEngine,
  parseAlgSafe,
  COLOR_LABEL_VI,
} from "./engine-adapter.js";
import { TimelineController } from "./timeline-controller.js";
import {
  CubeViewAdapter,
  renderFaceGridSVG,
  renderSixFaceNetSVG,
} from "./view-adapter.js";
import { createHostBridge } from "./host-bridge.js";
import { loadAllContent } from "./lesson-repository.js";
import { evaluateGoal } from "./goal-evaluator.js";
import { renderLastLayerTopSVG } from "./view-adapter.js";
import { ProgressStore, validateImportPayload } from "./progress-store.js";
import { buildRecognitionQuestion, getWeakCases } from "./practice-controller.js";
import { downloadRubikOfflinePack, checkRubikOfflineReady } from "./offline-manager.js";

const NOTATION_QUIZ_ITEMS = [
  { move: "R", correct: "Mặt Phải (Cam), 90° theo chiều kim đồng hồ (đẩy lên)", options: ["Mặt Phải (Cam), 90° theo chiều kim đồng hồ (đẩy lên)", "Mặt Phải (Cam), 90° ngược chiều kim đồng hồ (kéo xuống)", "Mặt Trái (Đỏ), 90° theo chiều kim đồng hồ"] },
  { move: "L", correct: "Mặt Trái (Đỏ), 90° theo chiều kim đồng hồ (kéo xuống)", options: ["Mặt Trái (Đỏ), 90° theo chiều kim đồng hồ (kéo xuống)", "Mặt Trái (Đỏ), 90° ngược chiều kim đồng hồ (đẩy lên)", "Mặt Phải (Cam), 90° theo chiều kim đồng hồ"] },
  { move: "D'", correct: "Mặt Dưới (Trắng), 90° ngược chiều kim đồng hồ (sang trái)", options: ["Mặt Dưới (Trắng), 90° ngược chiều kim đồng hồ (sang trái)", "Mặt Dưới (Trắng), 90° theo chiều kim đồng hồ (sang phải)", "Mặt Trên (Vàng), 90° ngược chiều kim đồng hồ"] },
  { move: "B", correct: "Mặt Sau (Xanh dương), 90° theo chiều kim đồng hồ (nhìn thẳng vào B)", options: ["Mặt Sau (Xanh dương), 90° theo chiều kim đồng hồ (nhìn thẳng vào B)", "Mặt Sau (Xanh dương), 90° ngược chiều kim đồng hồ", "Mặt Trước (Xanh lá), 90° theo chiều kim đồng hồ"] },
  { move: "U2", correct: "Mặt Trên (Vàng), xoay nửa vòng 180°", options: ["Mặt Trên (Vàng), xoay nửa vòng 180°", "Mặt Trên (Vàng), xoay 90° theo chiều kim đồng hồ", "Mặt Dưới (Trắng), xoay 180°"] },
];

const BASIC_MOVES = [
  "U", "U'", "U2", "D", "D'", "D2",
  "R", "R'", "R2", "L", "L'", "L2",
  "F", "F'", "F2", "B", "B'", "B2",
];

const ADV_MOVES = [
  "M", "M'", "M2", "E", "E'", "E2",
  "S", "S'", "S2", "x", "x'", "y",
  "y'", "z", "z'", "Rw", "Rw'", "Uw",
];

async function init() {
  const engine = await getRubikEngine();
  const timeline = new TimelineController(engine);
  const view = new CubeViewAdapter(document.getElementById("cube-3d-host"), engine);
  const progress = new ProgressStore();
  await progress.load();
  const content = await loadAllContent("./content");
  const allCases = [
    ...content.lessons,
    ...content.f2l,
    ...content.oll2LookEO,
    ...content.oll,
    ...content.pll,
  ];
  const allLessons = allCases;

  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
    timeline.reducedMotion = true;
  }

  let activeStageFilter = "all";
  let currentLesson = allLessons[0];
  let showNet = false;
  let showLetters = false;
  let showBackView = false;
  let practiceMode = false;
  let hintLevel = 0;
  let solRevealed = false;
  let quizIndex = 0;

  // DOM refs
  const viewHome = document.getElementById("view-home");
  const viewWorkspace = document.getElementById("view-workspace");
  const wsLayout = document.querySelector(".rk-ws-layout");
  const wsSidebar = document.getElementById("ws-sidebar");
  const btnOpenSidebar = document.getElementById("btn-open-sidebar");
  const btnBackNkpdf = document.getElementById("btn-back-nkpdf");
  const navHome = document.getElementById("nav-home");
  const navFree = document.getElementById("nav-free");
  const navPresent = document.getElementById("nav-present");
  const navTheme = document.getElementById("nav-theme");

  const svgL = document.getElementById("svg-face-L");
  const svgB = document.getElementById("svg-face-B");
  const netBox = document.getElementById("six-face-net-box");
  const tokensEl = document.getElementById("alg-tokens");
  const playBtn = document.getElementById("btn-play-pause");
  const loopBtn = document.getElementById("btn-loop");
  const speedSel = document.getElementById("sel-speed");
  const btnUndo = document.getElementById("btn-free-undo");
  const btnRedo = document.getElementById("btn-free-redo");
  const chkShortcuts = document.getElementById("chk-shortcuts");
  const inpAlg = document.getElementById("inp-custom-alg");
  const algFeedback = document.getElementById("alg-input-feedback");
  const fallback2D = document.getElementById("cube-2d-fallback");
  const practiceBanner = document.getElementById("practice-status-banner");
  const practiceBar = document.getElementById("practice-actions-bar");
  const algBox = document.querySelector(".rk-alg-box");
  const quizBox = document.getElementById("notation-quiz-box");
  const recogBox = document.getElementById("recognition-drill-box");
  const profileLabel = document.getElementById("nav-profile");
  const modalProfile = document.getElementById("modal-profile");
  const selProfile = document.getElementById("sel-profile");
  const btnBookmark = document.getElementById("btn-bookmark");
  let recognitionMode = false;
  let pendingImportData = null;

  function syncProfileUI() {
    const prof = progress.getActiveProfile();
    if (profileLabel) profileLabel.textContent = prof.name;
    selProfile.innerHTML = "";
    progress.listProfiles().forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.name;
      opt.selected = p.id === prof.id;
      selProfile.appendChild(opt);
    });
    const errBanner = document.getElementById("storage-error-banner");
    if (progress.storageError) {
      errBanner.textContent = progress.storageError;
      errBanner.classList.remove("hidden");
    } else {
      errBanner.classList.add("hidden");
    }
  }

  function saveCheckpointNow() {
    progress.setCheckpoint({
      lessonId: currentLesson?.caseId || null,
      stageFilter: activeStageFilter,
      mode: timeline.mode,
      stepIndex: timeline.stepIndex,
    });
    progress.save();
  }

  window.addEventListener("pagehide", saveCheckpointNow);

  const bridge = createHostBridge({
    onActivate: () => {},
    onSuspend: () => {
      timeline.pause();
      saveCheckpointNow();
      bridge.sendCheckpoint({
        lessonId: currentLesson?.caseId || null,
        mode: timeline.mode,
        stepIndex: timeline.stepIndex,
      });
    },
    onTheme: (payload) => {
      if (payload?.theme === "light") {
        document.body.classList.add("theme-light");
        document.body.classList.remove("theme-dark");
      } else if (payload?.theme === "dark") {
        document.body.classList.add("theme-dark");
        document.body.classList.remove("theme-light");
      }
    },
  });

  if (bridge.isEmbedded) {
    btnBackNkpdf.classList.remove("hidden");
    btnBackNkpdf.addEventListener("click", () => {
      timeline.pause();
      bridge.requestClose();
    });
  }

  function countStage(stage) {
    return allLessons.filter((l) => l.stage === stage).length;
  }

  function countMastered(arr) {
    return arr.filter((c) => progress.getCaseProgress(c.caseId).status === "mastered").length;
  }

  function renderHomeCards() {
    const weakCount = getWeakCases(allCases, progress).length;
    const categories = [
      { id: "notation", title: "Bắt đầu với Rubik 3×3", desc: "Cầm khối, ký hiệu U/D/R/L/F/B, prime & 180°", icon: "🧭", color: "#0284c7", badge: `${countStage("notation")} bài` },
      { id: "lbl", title: "Giải cơ bản từng tầng (LBL)", desc: "Lộ trình 7 bước hoàn chỉnh cho người mới", icon: "🧱", color: "#16a34a", badge: `${countStage("lbl")} bước` },
      { id: "cross", title: "Dấu cộng Cross", desc: "Làm Cross trắng dưới và khớp tâm bên", icon: "➕", color: "#2563eb", badge: `${countStage("cross")} bài` },
      { id: "f2l_intuitive", title: "F2L trực quan (6 cụm)", desc: "Hiểu bản chất ghép cặp góc–cạnh hai tầng đầu", icon: "🟧", color: "#ea580c", badge: `${countStage("f2l_intuitive")} cụm` },
      { id: "f2l", title: "Thư viện 41 F2L cơ bản", desc: "Đầy đủ 41 trường hợp khe FR đã kiểm định", icon: "🧱", color: "#f97316", badge: `${countMastered(content.f2l)}/${content.f2l.length}` },
      { id: "oll_2look", title: "2-Look OLL (10 công thức)", desc: "3 trường hợp cạnh (EO) + 7 trường hợp góc (CO)", icon: "🟨", color: "#eab308", badge: `10 CT` },
      { id: "oll", title: "Full OLL (57 trường hợp)", desc: "Đầy đủ 57 trường hợp định hướng tầng cuối", icon: "☀️", color: "#ca8a04", badge: `${countMastered(content.oll)}/${content.oll.length}` },
      { id: "pll_2look", title: "2-Look PLL (6 công thức)", desc: "2 hoán vị góc (CP) + 4 hoán vị cạnh (EP)", icon: "🔄", color: "#e11d48", badge: `6 CT` },
      { id: "pll", title: "Full PLL (21 trường hợp)", desc: "Đủ 21 tên chuẩn Aa..Z kèm nhận diện & AUF", icon: "🔁", color: "#dc2626", badge: `${countMastered(content.pll)}/${content.pll.length}` },
      { id: "technique", title: "Kỹ thuật & Fingertricks", desc: "Trigger vàng, Sledgehammer, Lookahead", icon: "⚡", color: "#9333ea", badge: `${countStage("technique")} bài` },
      { id: "weak", title: "Ôn phần còn yếu / Đánh dấu", desc: "Luyện lại các case đã đánh dấu hoặc cần ôn", icon: "🎯", color: "#0ea5e9", badge: `${weakCount} case` },
      { id: "free", title: "Tự xoay & Luyện tập", desc: "Giả lập 3D tự do, nhập công thức, undo/redo", icon: "🧊", color: "#7c3aed", badge: "Tự do" },
    ];
    const grid = document.getElementById("home-cards");
    grid.innerHTML = "";
    categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rk-home-card";
      btn.innerHTML = `
        <div class="rk-card-icon" style="background:${cat.color}22;color:${cat.color}">${cat.icon}</div>
        <div class="rk-card-body">
          <div class="rk-card-top">
            <span class="rk-card-title">${cat.title}</span>
            <span class="rk-badge">${cat.badge}</span>
          </div>
          <p class="rk-muted">${cat.desc}</p>
        </div>
      `;
      btn.addEventListener("click", () => {
        if (cat.id === "free") {
          openFreeWorkspace();
        } else {
          activeStageFilter = cat.id;
          const first = getFilteredCases()[0] || allLessons[0];
          openLesson(first);
        }
      });
      grid.appendChild(btn);
    });
  }

  const sidebarFilters = document.getElementById("sidebar-filters");
  const caseSearch = document.getElementById("case-search");
  if (caseSearch) {
    caseSearch.addEventListener("input", () => renderSidebar());
  }

  function getFilteredCases() {
    const q = (caseSearch?.value || "").trim().toLowerCase();
    let list = allLessons;
    if (activeStageFilter === "oll_2look") {
      list = allLessons.filter((l) => l.stage === "oll" && l.is2Look);
    } else if (activeStageFilter === "pll_2look") {
      list = allLessons.filter((l) => l.stage === "pll" && l.is2Look);
    } else if (activeStageFilter === "oll") {
      list = allLessons.filter((l) => l.stage === "oll" && !l.caseId.startsWith("OLL-2L-"));
    } else if (activeStageFilter === "weak") {
      list = getWeakCases(allCases, progress);
    } else if (activeStageFilter !== "all") {
      list = allLessons.filter((l) => l.stage === activeStageFilter);
    }
    if (q) {
      list = list.filter(
        (l) =>
          (l.titleVi || "").toLowerCase().includes(q) ||
          (l.standardName || "").toLowerCase().includes(q) ||
          (l.alg || "").toLowerCase().includes(q) ||
          (l.group || "").toLowerCase().includes(q)
      );
    }
    return list;
  }

  function renderSidebar() {
    const list = document.getElementById("sidebar-list");
    sidebarFilters?.classList.remove("hidden");
    list.innerHTML = "";
    const filtered = getFilteredCases();
    filtered.forEach((lesson) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `rk-list-item ${currentLesson?.caseId === lesson.caseId ? "active" : ""}`;
      btn.style.display = "flex";
      btn.style.alignItems = "center";
      btn.style.gap = "8px";
      let thumb = "";
      if (lesson.stage === "oll" || lesson.stage === "pll") {
        const st = engine.patternToStickers(engine.patternFromSetup(lesson.setupAlg));
        thumb = renderLastLayerTopSVG(st, { size: 42, mode: lesson.stage });
      }
      btn.innerHTML = `${thumb ? `<div style="flex-shrink:0">${thumb}</div>` : ""}<div style="min-width:0;flex:1"><div><strong>${lesson.titleVi}</strong></div><div class="rk-muted">${lesson.group}</div></div>`;
      btn.addEventListener("click", () => openLesson(lesson));
      list.appendChild(btn);
    });
  }

  function renderMoveButtons(containerId, moves) {
    const box = document.getElementById(containerId);
    box.innerHTML = "";
    moves.forEach((m) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rk-move-btn";
      btn.textContent = m;
      btn.addEventListener("click", () => {
        if (timeline.mode === "lesson") {
          setModePill("free");
          timeline.enterFreeMode(timeline.getCurrentPattern());
        }
        timeline.applyManualMove(m);
      });
      box.appendChild(btn);
    });
  }

  function setModePill(mode) {
    document.querySelectorAll(".rk-pill[data-mode]").forEach((p) => {
      p.classList.toggle("active", p.dataset.mode === mode);
    });
  }

  function renderQuiz() {
    if (currentLesson?.stage !== "notation") {
      quizBox.classList.add("hidden");
      return;
    }
    quizBox.classList.remove("hidden");
    const item = NOTATION_QUIZ_ITEMS[quizIndex % NOTATION_QUIZ_ITEMS.length];
    document.getElementById("quiz-prompt").textContent = `Ký hiệu: ${item.move}`;
    const optBox = document.getElementById("quiz-options");
    const fb = document.getElementById("quiz-feedback");
    optBox.innerHTML = "";
    fb.textContent = "";
    item.options.forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rk-quiz-opt";
      b.textContent = opt;
      b.addEventListener("click", () => {
        if (opt === item.correct) {
          b.classList.add("correct");
          fb.textContent = "✅ Chính xác! Đang minh họa trên khối 3D...";
          timeline.loadSequence({ mode: "lesson", setupAlg: "", alg: item.move, startStep: 0 });
          timeline.play();
          setTimeout(() => {
            quizIndex = (quizIndex + 1) % NOTATION_QUIZ_ITEMS.length;
            renderQuiz();
          }, 1800);
        } else {
          b.classList.add("wrong");
          fb.textContent = "❌ Chưa đúng. Nhìn trực diện vào chính mặt được gọi tên rồi xét chiều kim đồng hồ.";
        }
      });
      optBox.appendChild(b);
    });
  }

  function renderLessonMeta(lesson) {
    if (recognitionMode) {
      document.getElementById("case-badge").textContent = "NHẬN DIỆN";
      document.getElementById("case-title").textContent = "Đang ẩn tên case (Kiểm tra)";
      document.getElementById("case-goal").textContent = "Quan sát thế khối trên màn hình và chọn tên tương ứng.";
      document.getElementById("case-hold").textContent = "—";
      document.getElementById("case-recognition").textContent = "Đang ẩn gợi ý nhận diện.";
      document.getElementById("case-explanation").textContent = "—";
      document.getElementById("case-mistakes").textContent = "—";
      algBox.classList.add("hidden");
      practiceBar.classList.add("hidden");
      quizBox.classList.add("hidden");
      recogBox.classList.remove("hidden");
      return;
    }
    recogBox.classList.add("hidden");
    const prog = progress.getCaseProgress(lesson.caseId);
    btnBookmark.textContent = prog.bookmarked ? "★ Đã đánh dấu" : "☆ Đánh dấu";
    document.getElementById("case-badge").textContent = lesson.group;
    document.getElementById("case-title").textContent = lesson.titleVi;
    document.getElementById("case-goal").textContent = lesson.goalSummaryVi || "";
    document.getElementById("case-alg-text").textContent =
      practiceMode && !solRevealed ? "••• (Đang ẩn công thức để tự giải) •••" : (lesson.alg || "—");
    document.getElementById("case-hold").textContent = `Tư thế: ${lesson.holdVi || "—"}`;
    document.getElementById("case-recognition").textContent = `Nhận biết: ${lesson.recognitionVi || "—"}`;
    document.getElementById("case-explanation").textContent =
      practiceMode && !solRevealed ? "Tự xoay các mặt bên dưới để đạt mục tiêu, hoặc bấm Gợi ý." : (lesson.explanationVi || "—");
    document.getElementById("case-mistakes").textContent = lesson.commonMistakesVi || "—";
    practiceBar.classList.toggle("hidden", !practiceMode);
    algBox.classList.toggle("hidden", practiceMode && !solRevealed);
    renderQuiz();
  }

  function evaluatePracticeIfNeeded(snap) {
    if (!practiceMode || !currentLesson?.goalSpec || currentLesson.goalSpec.type === "notation_demo") {
      practiceBanner.classList.add("hidden");
      return;
    }
    const res = evaluateGoal(engine, snap.pattern, currentLesson.goalSpec);
    practiceBanner.classList.remove("hidden");
    if (res.passed) {
      practiceBanner.style.borderColor = "var(--accent-2)";
      practiceBanner.style.background = "rgba(34, 197, 94, 0.18)";
      practiceBanner.textContent = `✅ ${res.messageVi}` + (hintLevel > 0 ? ` (Đã dùng gợi ý mức ${hintLevel})` : " (Tự làm hoàn chỉnh!)");
      if (snap.freeMoves && snap.freeMoves.length > 0) {
        progress.recordAttempt(currentLesson.caseId, { passed: true, hintLevel });
        progress.save();
      }
    } else {
      practiceBanner.style.borderColor = "var(--warn)";
      practiceBanner.style.background = "rgba(245, 158, 11, 0.14)";
      practiceBanner.textContent = `🎯 ${res.messageVi}`;
    }
  }

  function renderTimelineTokens(snap) {
    tokensEl.innerHTML = "";
    if (snap.mode === "free") {
      if (snap.freeMoves.length === 0) {
        tokensEl.innerHTML = `<span class="rk-muted">Bấm nút xoay mặt hoặc nhập công thức bên dưới</span>`;
        return;
      }
      snap.freeMoves.forEach((m) => {
        const span = document.createElement("span");
        span.className = "rk-token done";
        span.textContent = m;
        tokensEl.appendChild(span);
      });
      return;
    }

    snap.moves.forEach((m, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const stepNum = idx + 1;
      btn.className = `rk-token ${stepNum < snap.stepIndex ? "done" : ""} ${stepNum === snap.stepIndex ? "current" : ""}`;
      btn.textContent = m;
      btn.title = `Đi đến sau bước ${stepNum}`;
      btn.addEventListener("click", () => timeline.seekTo(stepNum));
      tokensEl.appendChild(btn);
    });
  }

  function updateStickersUI(snap) {
    const stickers = engine.patternToStickers(snap.pattern);
    svgL.innerHTML = renderFaceGridSVG(stickers.L, { size: 70, showLetters });
    svgB.innerHTML = renderFaceGridSVG(stickers.B, { size: 70, showLetters });
    if (showNet) {
      netBox.classList.remove("hidden");
      netBox.innerHTML = renderSixFaceNetSVG(stickers, { cell: 16 });
    } else {
      netBox.classList.add("hidden");
    }
    const host3d = document.getElementById("cube-3d-host");
    if (view.webglLost) {
      host3d?.classList.add("hidden");
      fallback2D.classList.remove("hidden");
      fallback2D.innerHTML = `<div class="rk-muted" style="margin-bottom:6px">WebGL tạm ngưng — đang dùng chế độ 2D tương tác</div>` +
        renderSixFaceNetSVG(stickers, { cell: 20 });
    } else {
      host3d?.classList.remove("hidden");
      fallback2D.classList.add("hidden");
    }

    const hintEl = document.getElementById("rk-axis-hint");
    hintEl.textContent = `U: ${COLOR_LABEL_VI[stickers.U[4]]} · F: ${COLOR_LABEL_VI[stickers.F[4]]} · D: ${COLOR_LABEL_VI[stickers.D[4]]}`;
  }

  timeline.callbacks.onStateChange = (snap, meta) => {
    const tlPanel = document.getElementById("timeline-panel");
    if (tlPanel) {
      tlPanel.classList.toggle("hidden", snap.mode === "free");
    }
    view.syncState({
      pattern: snap.pattern,
      setupAlg: snap.setupAlg,
      moves: snap.moves,
      stepIndex: snap.stepIndex,
      speed: snap.speed,
      animateMove: meta.animateMove,
      isFree: snap.mode === "free",
      freeMoves: snap.freeMoves,
    });
    updateStickersUI(snap);
    renderTimelineTokens(snap);
    evaluatePracticeIfNeeded(snap);
    playBtn.textContent = snap.playing ? "⏸ Dừng" : "▶ Chạy";
    loopBtn.textContent = `🔁 Lặp: ${snap.loop ? "Bật" : "Tắt"}`;
    btnUndo.disabled = !snap.canUndo;
    btnRedo.disabled = !snap.canRedo;
  };

  function showView(which) {
    viewHome.classList.toggle("hidden", which !== "home");
    viewWorkspace.classList.toggle("hidden", which !== "workspace");
    navHome.classList.toggle("active", which === "home");
    navFree.classList.toggle("active", which === "workspace" && timeline.mode === "free" && !practiceMode);
    if (which === "workspace") {
      requestAnimationFrame(() => view.ensureMounted());
    }
  }

  function openLesson(lesson, startPractice = false) {
    recognitionMode = false;
    currentLesson = lesson;
    practiceMode = startPractice;
    hintLevel = 0;
    solRevealed = false;
    progress.markViewed(lesson.caseId);
    showView("workspace");
    setModePill(startPractice ? "practice" : "lesson");
    renderSidebar();
    renderLessonMeta(lesson);
    if (startPractice) {
      timeline.setupAlg = lesson.setupAlg || "";
      timeline.initialPattern = engine.patternFromSetup(lesson.setupAlg || "");
      timeline.enterFreeMode(timeline.initialPattern);
    } else {
      timeline.loadSequence({
        mode: "lesson",
        setupAlg: lesson.setupAlg,
        alg: lesson.alg,
        startStep: 0,
      });
    }
    saveCheckpointNow();
  }

  function startRecognitionDrill() {
    recognitionMode = true;
    practiceMode = false;
    showView("workspace");
    const pool = [...content.pll, ...content.oll];
    const q = buildRecognitionQuestion(pool);
    if (!q) return;
    currentLesson = q.target;
    renderLessonMeta(q.target);
    timeline.loadSequence({
      mode: "lesson",
      setupAlg: q.setupAlg,
      alg: "",
      startStep: 0,
    });
    const optBox = document.getElementById("recog-options");
    const fb = document.getElementById("recog-feedback");
    optBox.innerHTML = "";
    fb.textContent = q.auf ? `(Thế đang có AUF ngẫu nhiên: ${q.auf} — hãy quan sát hình dạng tương đối)` : "";
    q.options.forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rk-quiz-opt";
      b.textContent = `${opt.titleVi} (${opt.group})`;
      b.addEventListener("click", () => {
        if (opt.caseId === q.target.caseId) {
          b.classList.add("correct");
          fb.textContent = `✅ Đúng rồi! ${q.target.recognitionVi} — Công thức: ${q.target.alg}`;
          progress.recordAttempt(q.target.caseId, { passed: true, hintLevel: 0 });
        } else {
          b.classList.add("wrong");
          fb.textContent = `❌ Chưa đúng. Đáp án là ${q.target.titleVi}. Dấu hiệu: ${q.target.recognitionVi}`;
          progress.recordAttempt(q.target.caseId, { passed: false, hintLevel: 0 });
        }
        progress.save();
      });
      optBox.appendChild(b);
    });
  }

  function openFreeWorkspace() {
    practiceMode = false;
    showView("workspace");
    setModePill("free");
    timeline.enterFreeMode(engine.baseSolved);
    navFree.classList.add("active");
  }

  // Event bindings
  navHome.addEventListener("click", () => {
    timeline.pause();
    showView("home");
  });
  navFree.addEventListener("click", openFreeWorkspace);
  document.getElementById("btn-continue-learning").addEventListener("click", () => openLesson(currentLesson, false));
  navTheme.addEventListener("click", () => {
    const isLight = document.body.classList.toggle("theme-light");
    document.body.classList.toggle("theme-dark", !isLight);
  });
  navPresent.addEventListener("click", () => {
    const on = document.body.classList.toggle("present-mode");
    navPresent.classList.toggle("active", on);
  });

  document.getElementById("btn-toggle-sidebar").addEventListener("click", () => {
    wsSidebar.classList.add("hidden");
    wsLayout.classList.add("sidebar-collapsed");
    btnOpenSidebar.classList.remove("hidden");
  });
  btnOpenSidebar.addEventListener("click", () => {
    wsSidebar.classList.remove("hidden");
    wsLayout.classList.remove("sidebar-collapsed");
    btnOpenSidebar.classList.add("hidden");
  });

  document.querySelectorAll(".rk-pill[data-mode]").forEach((pill) => {
    pill.addEventListener("click", () => {
      const m = pill.dataset.mode;
      if (m === "free") {
        practiceMode = false;
        setModePill("free");
        renderLessonMeta(currentLesson);
        timeline.enterFreeMode(timeline.getCurrentPattern());
      } else if (m === "practice") {
        openLesson(currentLesson, true);
      } else {
        openLesson(currentLesson, false);
      }
    });
  });

  document.getElementById("btn-hint-next").addEventListener("click", () => {
    const hints = currentLesson.hintLevels || [];
    if (hintLevel < hints.length) {
      hintLevel++;
      practiceBanner.classList.remove("hidden");
      practiceBanner.textContent = `💡 Gợi ý ${hintLevel}/${hints.length}: ${hints[hintLevel - 1]}`;
    } else if (currentLesson.alg) {
      const firstTwo = currentLesson.alg.split(" ").slice(0, 2).join(" ");
      practiceBanner.classList.remove("hidden");
      practiceBanner.textContent = `💡 Gợi ý nước đầu: ${firstTwo} ...`;
    }
  });

  document.getElementById("btn-reveal-sol").addEventListener("click", () => {
    solRevealed = true;
    hintLevel = Math.max(hintLevel, 3);
    renderLessonMeta(currentLesson);
  });

  document.getElementById("btn-retry-practice").addEventListener("click", () => {
    openLesson(currentLesson, true);
  });

  document.getElementById("btn-std-cam")?.addEventListener("click", () => {
    showBackView = false;
    view.resetCamera();
  });
  document.getElementById("btn-toggle-net")?.addEventListener("click", () => {
    showNet = !showNet;
    updateStickersUI(timeline.getSnapshot());
  });
  document.getElementById("btn-toggle-letters")?.addEventListener("click", () => {
    showLetters = !showLetters;
    updateStickersUI(timeline.getSnapshot());
  });

  document.getElementById("btn-reset-lesson").addEventListener("click", () => {
    if (practiceMode) openLesson(currentLesson, true);
    else timeline.resetLesson();
  });
  document.getElementById("btn-step-back").addEventListener("click", () => timeline.stepBackward());
  document.getElementById("btn-step-fwd").addEventListener("click", () => timeline.stepForward());
  playBtn.addEventListener("click", () => timeline.togglePlay());
  speedSel.addEventListener("change", (e) => timeline.setSpeed(parseFloat(e.target.value)));
  loopBtn.addEventListener("click", () => timeline.setLoop(!timeline.loop));
  document.getElementById("btn-backview").addEventListener("click", () => {
    showBackView = !showBackView;
    view.toggleBackView(showBackView);
  });

  btnUndo.addEventListener("click", () => timeline.undo());
  btnRedo.addEventListener("click", () => timeline.redo());
  document.getElementById("btn-free-solved").addEventListener("click", () => {
    practiceMode = false;
    setModePill("free");
    timeline.resetToSolved();
  });
  document.getElementById("btn-free-scramble").addEventListener("click", () => {
    practiceMode = false;
    setModePill("free");
    const scr = engine.generatePracticeScramble(20);
    timeline.enterFreeMode(engine.patternFromSetup(scr));
  });
  document.getElementById("btn-toggle-adv-moves").addEventListener("click", () => {
    document.getElementById("move-buttons-adv").classList.toggle("hidden");
  });

  document.getElementById("btn-copy-alg").addEventListener("click", () => {
    const txt = document.getElementById("case-alg-text").textContent;
    if (txt && txt !== "—") navigator.clipboard?.writeText(txt).catch(() => {});
  });

  document.getElementById("btn-run-custom-alg").addEventListener("click", () => {
    const parsed = parseAlgSafe(inpAlg.value);
    if (!parsed.ok) {
      algFeedback.textContent = parsed.error;
      algFeedback.classList.remove("hidden");
      return;
    }
    algFeedback.classList.add("hidden");
    if (timeline.mode !== "free") {
      setModePill("free");
      timeline.enterFreeMode(timeline.getCurrentPattern());
    }
    if (parsed.normalized) timeline.applyManualMove(parsed.normalized);
  });

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    const ae = document.activeElement;
    const tag = ae && ae.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (ae && ae.isContentEditable)) return;

    const k = e.key;
    const low = k.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && low === "z") {
      e.preventDefault();
      if (e.shiftKey) timeline.redo();
      else timeline.undo();
      return;
    }
    if (k === " ") {
      e.preventDefault();
      timeline.togglePlay();
      return;
    }
    if (k === "ArrowLeft") {
      e.preventDefault();
      timeline.stepBackward();
      return;
    }
    if (k === "ArrowRight") {
      e.preventDefault();
      timeline.stepForward();
      return;
    }
    if (chkShortcuts.checked && ["u", "d", "r", "l", "f", "b"].includes(low) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const move = low.toUpperCase() + (e.shiftKey ? "'" : "");
      if (timeline.mode !== "free") {
        setModePill("free");
        timeline.enterFreeMode(timeline.getCurrentPattern());
      }
      timeline.applyManualMove(move);
    }
  });

  document.getElementById("cube-3d-host").addEventListener("rubik-webgl-lost", () => {
    updateStickersUI(timeline.getSnapshot());
  });
  document.getElementById("cube-3d-host").addEventListener("rubik-webgl-restored", () => {
    updateStickersUI(timeline.getSnapshot());
  });

  renderHomeCards();
  renderSidebar();
  renderMoveButtons("move-buttons-basic", BASIC_MOVES);
  renderMoveButtons("move-buttons-adv", ADV_MOVES);
  syncProfileUI();

  // Phase 4 event bindings: Recognition, Bookmark, Profile Modal, Export/Import
  document.getElementById("nav-recog")?.addEventListener("click", startRecognitionDrill);
  document.getElementById("btn-next-recog")?.addEventListener("click", startRecognitionDrill);
  btnBookmark?.addEventListener("click", () => {
    if (!currentLesson) return;
    const bm = progress.toggleBookmark(currentLesson.caseId);
    btnBookmark.textContent = bm ? "★ Đã đánh dấu" : "☆ Đánh dấu";
    progress.save();
  });

  document.getElementById("nav-profile")?.addEventListener("click", async () => {
    syncProfileUI();
    modalProfile.classList.remove("hidden");
    const st = await checkRubikOfflineReady();
    const offTxt = document.getElementById("offline-status-text");
    if (offTxt) {
      offTxt.textContent = st.ready
        ? `✅ Đã sẵn sàng offline (v${st.version}, ${st.cachedCount} tệp)`
        : "Chưa tải đầy đủ cho chế độ ngoại tuyến";
    }
  });
  document.getElementById("btn-download-offline")?.addEventListener("click", async () => {
    const offTxt = document.getElementById("offline-status-text");
    try {
      if (offTxt) offTxt.textContent = "⏳ Đang tải gói học...";
      const res = await downloadRubikOfflinePack(({ done, total }) => {
        if (offTxt) offTxt.textContent = `⏳ Đang tải ${done}/${total} tệp...`;
      });
      if (offTxt) offTxt.textContent = `✅ Đã sẵn sàng offline (v${res.version}, ${res.total} tệp)`;
    } catch (err) {
      if (offTxt) offTxt.textContent = `❌ Tải lỗi: ${err.message} (bấm lại để thử lại)`;
    }
  });
  document.getElementById("btn-close-profile")?.addEventListener("click", () => {
    modalProfile.classList.add("hidden");
  });
  selProfile?.addEventListener("change", (e) => {
    progress.switchProfile(e.target.value);
    progress.save();
    syncProfileUI();
    renderHomeCards();
    renderSidebar();
  });
  document.getElementById("btn-create-profile")?.addEventListener("click", () => {
    const inp = document.getElementById("inp-new-profile");
    if (progress.createProfile(inp.value)) {
      inp.value = "";
      progress.save();
      syncProfileUI();
      renderHomeCards();
    }
  });
  document.getElementById("btn-export-json")?.addEventListener("click", () => {
    const blob = new Blob([progress.exportJson()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nkpdf-rubik-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  document.getElementById("inp-import-json")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const val = validateImportPayload(text);
    const prevBox = document.getElementById("import-preview-box");
    const prevTxt = document.getElementById("import-preview-text");
    if (!val.ok) {
      pendingImportData = null;
      prevBox.classList.remove("hidden");
      prevTxt.textContent = `❌ ${val.error}`;
      return;
    }
    pendingImportData = val.data;
    prevBox.classList.remove("hidden");
    prevTxt.textContent = `Tìm thấy ${val.preview.profileCount} hồ sơ (${val.preview.profileNames.join(", ")}) với ${val.preview.totalCases} bản ghi case.`;
  });
  document.getElementById("btn-confirm-import-merge")?.addEventListener("click", () => {
    if (!pendingImportData) return;
    progress.importValidated(pendingImportData, "merge");
    progress.save();
    pendingImportData = null;
    document.getElementById("import-preview-box").classList.add("hidden");
    syncProfileUI();
    renderHomeCards();
  });
  document.getElementById("btn-cancel-import")?.addEventListener("click", () => {
    pendingImportData = null;
    document.getElementById("import-preview-box").classList.add("hidden");
  });

  // Restore checkpoint if available
  const cp = progress.getActiveProfile()?.checkpoint;
  if (cp?.lessonId) {
    const found = allCases.find((c) => c.caseId === cp.lessonId);
    if (found) currentLesson = found;
  }

  showView("home");
  bridge.sendReady({ version: "1.0.0" });
}

init().catch((err) => {
  console.error("Rubik init failed:", err);
});
