export async function loadJsonSafe(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Không tải được ${url} (${resp.status})`);
  return resp.json();
}

export async function loadAllContent(basePath = "./content") {
  const [lessons, f2l, oll, pll, sources] = await Promise.all([
    loadJsonSafe(`${basePath}/lessons.vi.json`),
    loadJsonSafe(`${basePath}/f2l.json`),
    loadJsonSafe(`${basePath}/oll.json`),
    loadJsonSafe(`${basePath}/pll.json`),
    loadJsonSafe(`${basePath}/sources.json`),
  ]);

  return {
    lessons: lessons.lessons || [],
    f2l: f2l.cases || [],
    oll: oll.cases || [],
    oll2LookEO: oll.twoLookEO || [],
    pll: pll.cases || [],
    sources: sources.sources || [],
  };
}
