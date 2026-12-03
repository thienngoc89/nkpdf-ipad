export const SCHEMA_VERSION = 1;
const LS_KEY = "nkpdf.rubik.store.v1";
const IDB_NAME = "nkpdf_rubik_db";
const IDB_STORE = "kv";
const IDB_KEY = "store_v1";

export function createDefaultStore() {
  return {
    schemaVersion: SCHEMA_VERSION,
    activeProfileId: "default",
    profiles: {
      default: {
        id: "default",
        name: "Mặc định",
        cases: {}, // caseId -> { status, attempts, solvedNoHint, hintsUsed, bookmarked, lastUpdated }
        checkpoint: null,
      },
      thay_ngoc: {
        id: "thay_ngoc",
        name: "Thầy Ngọc",
        cases: {},
        checkpoint: null,
      },
    },
    settings: {
      theme: "dark",
      speed: 1,
      showLetters: false,
      shortcuts: true,
    },
  };
}

export function validateImportPayload(rawText) {
  if (typeof rawText !== "string" || rawText.length > 2_000_000) {
    return { ok: false, error: "Tệp JSON quá lớn hoặc không hợp lệ (> 2MB)." };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (_) {
    return { ok: false, error: "Tệp không đúng định dạng JSON." };
  }
  if (!parsed || typeof parsed !== "object" || parsed.schemaVersion !== SCHEMA_VERSION) {
    return { ok: false, error: "Phiên bản schema không khớp (yêu cầu schemaVersion: 1)." };
  }
  if (!parsed.profiles || typeof parsed.profiles !== "object") {
    return { ok: false, error: "Thiếu dữ liệu hồ sơ (profiles)." };
  }
  const profileIds = Object.keys(parsed.profiles);
  let totalCases = 0;
  for (const pid of profileIds) {
    const p = parsed.profiles[pid];
    if (!p || typeof p.name !== "string" || typeof p.cases !== "object") {
      return { ok: false, error: `Hồ sơ '${pid}' sai cấu trúc.` };
    }
    totalCases += Object.keys(p.cases).length;
  }
  return {
    ok: true,
    data: parsed,
    preview: {
      profileCount: profileIds.length,
      profileNames: profileIds.map((id) => parsed.profiles[id].name),
      totalCases,
    },
  };
}

export class ProgressStore {
  constructor(storageBackend = null) {
    this.backend = storageBackend;
    this.data = createDefaultStore();
    this.storageError = null;
  }

  async load() {
    try {
      let raw = null;
      if (this.backend) {
        raw = await this.backend.get();
      } else {
        raw = await this._idbGet();
        if (!raw && typeof localStorage !== "undefined") {
          raw = localStorage.getItem(LS_KEY);
        }
      }
      if (raw) {
        const val = validateImportPayload(typeof raw === "string" ? raw : JSON.stringify(raw));
        if (val.ok) {
          this.data = val.data;
        }
      }
    } catch (err) {
      this.storageError = err?.message || "Không thể đọc dữ liệu tiến độ cục bộ.";
    }
    return this.data;
  }

  async save() {
    try {
      const serialized = JSON.stringify(this.data);
      if (this.backend) {
        await this.backend.set(serialized);
      } else {
        await this._idbSet(serialized);
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(LS_KEY, serialized);
        }
      }
      this.storageError = null;
      return true;
    } catch (err) {
      this.storageError = err?.message || "Lỗi ghi bộ nhớ cục bộ (có thể trình duyệt đang chặn lưu trữ).";
      return false;
    }
  }

  getActiveProfile() {
    return this.data.profiles[this.data.activeProfileId] || Object.values(this.data.profiles)[0];
  }

  listProfiles() {
    return Object.values(this.data.profiles);
  }

  switchProfile(profileId) {
    if (this.data.profiles[profileId]) {
      this.data.activeProfileId = profileId;
      return true;
    }
    return false;
  }

  createProfile(name) {
    const clean = String(name || "").trim().slice(0, 40);
    if (!clean) return null;
    const id = "prof_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    this.data.profiles[id] = {
      id,
      name: clean,
      cases: {},
      checkpoint: null,
    };
    this.data.activeProfileId = id;
    return this.data.profiles[id];
  }

  getCaseProgress(caseId) {
    const prof = this.getActiveProfile();
    return prof.cases[caseId] || {
      status: "unseen", // unseen | viewed | practicing | mastered | needs_review
      attempts: 0,
      solvedNoHint: 0,
      hintsUsed: 0,
      bookmarked: false,
      lastUpdated: null,
    };
  }

  // Playing animation only marks 'viewed' (never 'mastered')
  markViewed(caseId) {
    const prof = this.getActiveProfile();
    const cur = this.getCaseProgress(caseId);
    if (cur.status === "unseen") {
      cur.status = "viewed";
      cur.lastUpdated = new Date().toISOString();
      prof.cases[caseId] = cur;
    }
  }

  toggleBookmark(caseId) {
    const prof = this.getActiveProfile();
    const cur = this.getCaseProgress(caseId);
    cur.bookmarked = !cur.bookmarked;
    cur.lastUpdated = new Date().toISOString();
    prof.cases[caseId] = cur;
    return cur.bookmarked;
  }

  recordAttempt(caseId, { passed, hintLevel = 0 } = {}) {
    const prof = this.getActiveProfile();
    const cur = this.getCaseProgress(caseId);
    cur.attempts += 1;
    cur.hintsUsed += hintLevel;
    cur.lastUpdated = new Date().toISOString();
    if (passed) {
      if (hintLevel === 0) {
        cur.solvedNoHint += 1;
        cur.status = cur.solvedNoHint >= 2 ? "mastered" : "practicing";
      } else {
        cur.status = cur.status === "mastered" ? "mastered" : "needs_review";
      }
    } else {
      cur.status = "needs_review";
    }
    prof.cases[caseId] = cur;
    return cur;
  }

  setCheckpoint(cp) {
    const prof = this.getActiveProfile();
    prof.checkpoint = cp;
  }

  exportJson() {
    return JSON.stringify(this.data, null, 2);
  }

  importValidated(validatedData, mode = "merge") {
    if (mode === "replace") {
      this.data = validatedData;
    } else {
      for (const [pid, p] of Object.entries(validatedData.profiles)) {
        if (!this.data.profiles[pid]) {
          this.data.profiles[pid] = p;
        } else {
          Object.assign(this.data.profiles[pid].cases, p.cases);
        }
      }
    }
  }

  _idbGet() {
    if (typeof indexedDB === "undefined") return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) {
            req.result.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => {
          const tx = req.result.transaction(IDB_STORE, "readonly");
          const getReq = tx.objectStore(IDB_STORE).get(IDB_KEY);
          getReq.onsuccess = () => resolve(getReq.result || null);
          getReq.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  _idbSet(val) {
    if (typeof indexedDB === "undefined") return Promise.resolve();
    return new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) {
            req.result.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => {
          const tx = req.result.transaction(IDB_STORE, "readwrite");
          tx.objectStore(IDB_STORE).put(val, IDB_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }
}
