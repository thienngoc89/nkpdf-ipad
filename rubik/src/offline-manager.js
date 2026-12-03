export async function getRubikOfflineManifest() {
  const coreFiles = [
    "./index.html",
    "./styles/rubik.css",
    "./src/main.js",
    "./src/host-bridge.js",
    "./src/engine-adapter.js",
    "./src/view-adapter.js",
    "./src/timeline-controller.js",
    "./src/lesson-repository.js",
    "./src/goal-evaluator.js",
    "./src/practice-controller.js",
    "./src/progress-store.js",
    "./src/offline-manager.js",
  ];

  const [buildRes, contentRes] = await Promise.all([
    fetch("./dist/build-manifest.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch("./content/content-manifest.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);

  const distFiles = (buildRes?.outputs || []).map((o) => "./" + o.file);
  const contentFiles = contentRes?.files || [
    "./content/lessons.vi.json",
    "./content/f2l.json",
    "./content/oll.json",
    "./content/pll.json",
    "./content/sources.json",
  ];

  return {
    version: contentRes?.contentVersion || "1.0.0",
    files: Array.from(new Set([...coreFiles, ...distFiles, ...contentFiles])),
  };
}

export async function downloadRubikOfflinePack(onProgress) {
  if (!("caches" in window)) {
    throw new Error("Trình duyệt không hỗ trợ Cache API.");
  }
  const manifest = await getRubikOfflineManifest();
  const cache = await caches.open("nkpdf-rubik-v1");
  let done = 0;
  const total = manifest.files.length;

  for (const rel of manifest.files) {
    const resp = await fetch(rel, { cache: "no-cache" });
    if (!resp.ok) {
      throw new Error(`Lỗi tải tệp ${rel} (${resp.status})`);
    }
    await cache.put(rel, resp);
    done++;
    onProgress?.({ done, total, current: rel });
  }

  localStorage.setItem("nkpdf.rubik.offlineVersion", manifest.version);
  return { version: manifest.version, total };
}

export async function checkRubikOfflineReady() {
  if (!("caches" in window)) return { ready: false, version: null };
  try {
    const cache = await caches.open("nkpdf-rubik-v1");
    const keys = await cache.keys();
    const ver = localStorage.getItem("nkpdf.rubik.offlineVersion");
    return { ready: keys.length >= 15 && Boolean(ver), version: ver, cachedCount: keys.length };
  } catch (_) {
    return { ready: false, version: null };
  }
}
