// src/lib/falsify.ts
// FLORA 可证伪审计协议（TypeScript 版，自包含、零外部依赖）。
// 移植自 github.com/yimeng2026/FLORA analysis/falsify.py。
// 四条硬规则：R1 最少种子；R2 匹配随机零模型 C2；R3 配对 bootstrap + BH；R4 整数 KILL 判据。

export type Verdict = "PASS" | "FAIL" | "INSUFFICIENT_SEEDS";

export interface FalsifyParams {
  mode: "distance" | "precision";
  // distance 模式：每个 target 的 c1/c2/c0 为各 seed 的均值数组
  // precision 模式：每个 target 的 c1/c2 为单值 precision（数组长度=1 即可）
  targets: Array<{ name: string; c1: number[]; c2: number[]; c0?: number[] }>;
  seedMin?: number;
  margin?: number; // Å，distance 模式 C1 须比 C2 至少小这么多
  alpha?: number;
  nboot?: number;
  rngSeed?: number;
}

export interface TargetResult {
  name: string;
  verdict: Verdict;
  n: number;
  meanC1: number | null;
  meanC2: number | null;
  meanC0: number | null;
  diff: number | null;
  ciLo: number | null;
  p: number | null;
  bhReject?: boolean;
}

export interface ProtocolResult {
  overall: "G1 PASS" | "G1 KILL (null)";
  mode: FalsifyParams["mode"];
  results: TargetResult[];
}

// 确定性 PRNG（mulberry32），保证 CI 可复现
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mean(xs: number[]): number {
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

function percentile(sortedAsc: number[], q: number): number {
  const pos = (sortedAsc.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sortedAsc[base + 1] !== undefined ? sortedAsc[base + 1] : sortedAsc[base];
  return sortedAsc[base] + rest * (next - sortedAsc[base]);
}

// 配对 bootstrap：返回 (c2 - c1) 的均值、CI 下界、单侧 p（distance 模式：越大越好）
function bootPaired(c1: number[], c2: number[], nboot: number, alpha: number, seed: number) {
  const n = Math.min(c1.length, c2.length);
  const a = c1.slice(0, n);
  const b = c2.slice(0, n);
  const rng = mulberry32(seed);
  const diffs = new Array<number>(nboot);
  for (let i = 0; i < nboot; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) {
      const k = Math.floor(rng() * n);
      s += b[k] - a[k];
    }
    diffs[i] = s / n;
  }
  const sorted = diffs.slice().sort((x, y) => x - y);
  const ciLo = percentile(sorted, alpha);
  let le = 0;
  for (const d of diffs) if (d <= 0) le++;
  const p = (le + 1) / (nboot + 1);
  return { eff: mean(diffs), ciLo, p };
}

function falsifyTargetDistance(t: { name: string; c1: number[]; c2: number[]; c0?: number[] },
  seedMin: number, margin: number, alpha: number, nboot: number, seed: number): TargetResult {
  const n = Math.min(t.c1.length, t.c2.length, t.c0 ? t.c0.length : Infinity);
  if (n < seedMin) {
    return { name: t.name, verdict: "INSUFFICIENT_SEEDS", n,
      meanC1: t.c1.length ? round(mean(t.c1)) : null, meanC2: t.c2.length ? round(mean(t.c2)) : null,
      meanC0: t.c0 && t.c0.length ? round(mean(t.c0)) : null, diff: null, ciLo: null, p: null };
  }
  const { eff, ciLo, p } = bootPaired(t.c1, t.c2, nboot, alpha, seed);
  const m1 = mean(t.c1), m2 = mean(t.c2);
  const killInt = Math.round(m2 * 100) >= Math.round(m1 * 100) + Math.round(margin * 100);
  const passed = eff > 0 && ciLo > 0 && killInt && m1 < m2;
  return { name: t.name, verdict: passed ? "PASS" : "FAIL", n,
    meanC1: round(m1), meanC2: round(m2), meanC0: t.c0 && t.c0.length ? round(mean(t.c0)) : null,
    diff: round(eff), ciLo: round(ciLo), p: round4(p) };
}

function falsifyPrecision(pairs: Array<{ name: string; c1: number[]; c2: number[] }>,
  alpha: number, nboot: number, seed: number): TargetResult[] {
  // precision 模式：把每个 target 视为一个观测，跨 target 配对 bootstrap (c1 - c2)
  const a = pairs.map((p) => mean(p.c1));
  const b = pairs.map((p) => mean(p.c2));
  const n = pairs.length;
  const rng = mulberry32(seed);
  const diffs = new Array<number>(nboot);
  for (let i = 0; i < nboot; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) {
      const k = Math.floor(rng() * n);
      s += a[k] - b[k];
    }
    diffs[i] = s / n;
  }
  const sorted = diffs.slice().sort((x, y) => x - y);
  const ciLo = percentile(sorted, alpha);
  let le = 0;
  for (const d of diffs) if (d <= 0) le++;
  const p = (le + 1) / (nboot + 1);
  return pairs.map((pr) => ({
    name: pr.name, verdict: ciLo > 0 ? ("PASS" as Verdict) : ("FAIL" as Verdict), n,
    meanC1: round(mean(pr.c1)), meanC2: round(mean(pr.c2)), meanC0: null,
    diff: round(mean(a) - mean(b)), ciLo: round(ciLo), p: round4(p),
  }));
}

function benjaminiHochberg(pvals: number[], alpha: number): boolean[] {
  const m = pvals.length;
  const order = pvals.map((p, i) => [p, i] as [number, number]).sort((x, y) => x[0] - y[0]);
  let maxrank = 0;
  order.forEach(([p], rank) => { if (p <= ((rank + 1) / m) * alpha) maxrank = rank + 1; });
  const reject = new Array<boolean>(m).fill(false);
  for (let rank = 0; rank < maxrank; rank++) reject[order[rank][1]] = true;
  return reject;
}

export function falsify(params: FalsifyParams): ProtocolResult {
  const seedMin = params.seedMin ?? 3;
  const margin = params.margin ?? 0.2;
  const alpha = params.alpha ?? 0.05;
  const nboot = params.nboot ?? 5000;
  const seed = params.rngSeed ?? 0;

  let results: TargetResult[];
  if (params.mode === "precision") {
    results = falsifyPrecision(params.targets, alpha, nboot, seed);
  } else {
    results = params.targets.map((t) => falsifyTargetDistance(t, seedMin, margin, alpha, nboot, seed));
  }

  // BH 跨靶点（仅对有 p 的）
  const idx = results.map((r, i) => [r, i] as [TargetResult, number]).filter(([r]) => r.p !== null);
  if (idx.length > 0) {
    const rej = benjaminiHochberg(idx.map(([r]) => r.p as number), alpha);
    idx.forEach(([, i], k) => { results[i].bhReject = rej[k]; });
  }
  for (const r of results) {
    if (r.verdict === "PASS" && r.bhReject === false) r.verdict = "FAIL";
  }
  const npass = results.filter((r) => r.verdict === "PASS").length;
  return { overall: npass > 0 ? "G1 PASS" : "G1 KILL (null)", mode: params.mode, results };
}

function round(x: number): number { return Math.round(x * 1000) / 1000; }
function round4(x: number): number { return Math.round(x * 10000) / 10000; }
