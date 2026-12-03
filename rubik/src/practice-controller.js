export function buildRecognitionQuestion(pool, targetCase = null) {
  if (!pool || pool.length < 4) return null;
  const target = targetCase || pool[Math.floor(Math.random() * pool.length)];
  const distractors = pool
    .filter((c) => c.caseId !== target.caseId)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  const aufs = ["", "U", "U'", "U2"];
  const auf = aufs[Math.floor(Math.random() * aufs.length)];
  return {
    target,
    auf,
    setupAlg: auf ? `${target.setupAlg} ${auf}`.trim() : target.setupAlg,
    options,
  };
}

export function getWeakCases(allCases, progressStore) {
  return allCases.filter((c) => {
    const p = progressStore.getCaseProgress(c.caseId);
    return p.status === "needs_review" || p.bookmarked;
  });
}
