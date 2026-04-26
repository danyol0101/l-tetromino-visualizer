/**
 * Count-analysis: for each cell in a valid box, count how many distinct
 * L-tetromino tilings exist when THAT cell is the missing one.
 *
 * Uses DLX (dlxCountAll) for fast exact-cover counting.
 * Only tests even-parity cells — odd-parity cells are provably impossible
 * (checkerboard theorem: every L-tet covers 2 even + 2 odd cells).
 *
 * Designed to run inside a Web Worker.
 */

import type { Cell } from "./types";
import { dlxCountAll } from "./dlx";

export type CountStatus =
  | { kind: "pending" }
  | { kind: "skipped" }          // odd parity — impossible by theorem
  | { kind: "zero" }             // even parity but no tiling exists
  | { kind: "counted"; count: number }
  | { kind: "timeout" };         // shouldStop fired before this cell finished

export interface CountAnalysisResult {
  dimensions: [number, number, number];
  /** Flat array indexed x*Y*Z + y*Z + z */
  statuses: CountStatus[];
  stats: CountAnalysisStats;
}

export interface CountAnalysisStats {
  totalCells: number;
  testedCells: number;         // even-parity cells actually run
  skippedCells: number;        // odd-parity
  tileableCells: number;       // count > 0
  notTileableCells: number;    // count === 0 (even parity but no tiling)
  maxCount: number;
  minCountPositive: number;    // min over tileable cells
  totalTilings: number;        // sum of counts across all tileable cells
  symmetricPositions: SymmetryCheck[];
  byPositionType: Record<"corner" | "edge" | "face" | "interior", {
    total: number;
    tileable: number;
    maxCount: number;
    avgCount: number;
  }>;
}

export interface SymmetryCheck {
  description: string;
  holds: boolean;
}

export interface CountProgress {
  done: number;
  total: number;         // total even-parity cells
  lastCell: Cell;
  lastCount: number;
  lastStatus: CountStatus;
}

// ── Parity helpers ────────────────────────────────────────────────────────────

function isEvenParity(x: number, y: number, z: number): boolean {
  return (x + y + z) % 2 === 0;
}

// ── Position classifier (duplicated from backtrack.ts to avoid cross-dep) ────

type PosType = "corner" | "edge" | "face" | "interior";

function classifyPos(x: number, y: number, z: number, X: number, Y: number, Z: number): PosType {
  const faces = (x === 0 || x === X - 1 ? 1 : 0)
              + (y === 0 || y === Y - 1 ? 1 : 0)
              + (z === 0 || z === Z - 1 ? 1 : 0);
  if (faces === 3) return "corner";
  if (faces === 2) return "edge";
  if (faces === 1) return "face";
  return "interior";
}

// ── Main runner ───────────────────────────────────────────────────────────────

export function runCountAnalysis(
  X: number,
  Y: number,
  Z: number,
  timeLimitPerCell: number,
  onProgress: (p: CountProgress) => void,
  onComplete: (r: CountAnalysisResult) => void,
  shouldStop: () => boolean,
): void {
  const total = X * Y * Z;
  const statuses: CountStatus[] = new Array(total).fill({ kind: "pending" });
  const idx = (x: number, y: number, z: number) => x * Y * Z + y * Z + z;

  // Count how many even-parity cells there are (total work)
  let evenCount = 0;
  for (let x = 0; x < X; x++)
    for (let y = 0; y < Y; y++)
      for (let z = 0; z < Z; z++)
        if (isEvenParity(x, y, z)) evenCount++;

  let done = 0;

  for (let x = 0; x < X; x++) {
    for (let y = 0; y < Y; y++) {
      for (let z = 0; z < Z; z++) {
        if (shouldStop()) return;

        const i = idx(x, y, z);

        if (!isEvenParity(x, y, z)) {
          statuses[i] = { kind: "skipped" };
          continue;
        }

        let stopped = false;
        const deadline = Date.now() + timeLimitPerCell;
        const stopFn = () => shouldStop() || (stopped = Date.now() > deadline);

        const count = dlxCountAll(X, Y, Z, [x, y, z], undefined, stopFn);

        let status: CountStatus;
        if (stopped) {
          status = { kind: "timeout" };
        } else if (count === 0) {
          status = { kind: "zero" };
        } else {
          status = { kind: "counted", count };
        }

        statuses[i] = status;
        done++;

        onProgress({
          done,
          total: evenCount,
          lastCell: [x, y, z],
          lastCount: count,
          lastStatus: status,
        });
      }
    }
  }

  onComplete({
    dimensions: [X, Y, Z],
    statuses,
    stats: computeStats(X, Y, Z, statuses),
  });
}

function computeStats(X: number, Y: number, Z: number, statuses: CountStatus[]): CountAnalysisStats {
  const idx = (x: number, y: number, z: number) => x * Y * Z + y * Z + z;
  const total = X * Y * Z;

  let tested = 0, skipped = 0, tileable = 0, notTileable = 0;
  let maxCount = 0, minCountPositive = Infinity, totalTilings = 0;

  const byType: CountAnalysisStats["byPositionType"] = {
    corner:   { total: 0, tileable: 0, maxCount: 0, avgCount: 0 },
    edge:     { total: 0, tileable: 0, maxCount: 0, avgCount: 0 },
    face:     { total: 0, tileable: 0, maxCount: 0, avgCount: 0 },
    interior: { total: 0, tileable: 0, maxCount: 0, avgCount: 0 },
  };

  const countSums: Record<PosType, number> = { corner: 0, edge: 0, face: 0, interior: 0 };

  for (let x = 0; x < X; x++) {
    for (let y = 0; y < Y; y++) {
      for (let z = 0; z < Z; z++) {
        const s = statuses[idx(x, y, z)];
        const pt = classifyPos(x, y, z, X, Y, Z);
        byType[pt].total++;

        if (s.kind === "skipped") { skipped++; continue; }
        tested++;

        if (s.kind === "counted") {
          const c = s.count;
          tileable++;
          byType[pt].tileable++;
          countSums[pt] += c;
          if (c > maxCount) maxCount = c;
          if (c > 0 && c < minCountPositive) minCountPositive = c;
          if (c > byType[pt].maxCount) byType[pt].maxCount = c;
          totalTilings += c;
        } else if (s.kind === "zero") {
          notTileable++;
        }
      }
    }
  }

  if (minCountPositive === Infinity) minCountPositive = 0;

  // Average counts per type
  for (const pt of ["corner", "edge", "face", "interior"] as PosType[]) {
    const b = byType[pt];
    b.avgCount = b.tileable > 0 ? countSums[pt] / b.tileable : 0;
  }

  // Symmetry checks
  const symChecks = checkSymmetries(X, Y, Z, statuses);

  return {
    totalCells: total,
    testedCells: tested,
    skippedCells: skipped,
    tileableCells: tileable,
    notTileableCells: notTileable,
    maxCount,
    minCountPositive,
    totalTilings,
    symmetricPositions: symChecks,
    byPositionType: byType,
  };
}

function checkSymmetries(
  X: number, Y: number, Z: number, statuses: CountStatus[]
): SymmetryCheck[] {
  const checks: SymmetryCheck[] = [];
  const idx = (x: number, y: number, z: number) => x * Y * Z + y * Z + z;

  function countOf(x: number, y: number, z: number): number | null {
    const s = statuses[idx(x, y, z)];
    if (s.kind === "counted") return s.count;
    if (s.kind === "zero") return 0;
    return null; // pending/skipped/timeout
  }

  // X-reflection symmetry: (x,y,z) ↔ (X-1-x, y, z)
  let xReflOk = true;
  outer: for (let x = 0; x < X; x++)
    for (let y = 0; y < Y; y++)
      for (let z = 0; z < Z; z++) {
        const a = countOf(x, y, z), b = countOf(X - 1 - x, y, z);
        if (a !== null && b !== null && a !== b) { xReflOk = false; break outer; }
      }
  checks.push({ description: "X-reflection: count(x,y,z) = count(X−1−x,y,z)", holds: xReflOk });

  // Y-reflection symmetry
  let yReflOk = true;
  outer2: for (let x = 0; x < X; x++)
    for (let y = 0; y < Y; y++)
      for (let z = 0; z < Z; z++) {
        const a = countOf(x, y, z), b = countOf(x, Y - 1 - y, z);
        if (a !== null && b !== null && a !== b) { yReflOk = false; break outer2; }
      }
  checks.push({ description: "Y-reflection: count(x,y,z) = count(x,Y−1−y,z)", holds: yReflOk });

  // Z-reflection symmetry
  let zReflOk = true;
  outer3: for (let x = 0; x < X; x++)
    for (let y = 0; y < Y; y++)
      for (let z = 0; z < Z; z++) {
        const a = countOf(x, y, z), b = countOf(x, y, Z - 1 - z);
        if (a !== null && b !== null && a !== b) { zReflOk = false; break outer3; }
      }
  checks.push({ description: "Z-reflection: count(x,y,z) = count(x,y,Z−1−z)", holds: zReflOk });

  // For cubes: cyclic permutation symmetry (x,y,z) → (y,z,x)
  if (X === Y && Y === Z) {
    let cyclicOk = true;
    outer4: for (let x = 0; x < X; x++)
      for (let y = 0; y < Y; y++)
        for (let z = 0; z < Z; z++) {
          const a = countOf(x, y, z), b = countOf(y, z, x);
          if (a !== null && b !== null && a !== b) { cyclicOk = false; break outer4; }
        }
    checks.push({ description: "Cubic cyclic: count(x,y,z) = count(y,z,x)", holds: cyclicOk });
  }

  return checks;
}

export function validateCountAnalysis(X: number, Y: number, Z: number): string | null {
  if (X < 3 || Y < 3 || Z < 3) return "All sides must be ≥ 3.";
  if ((X * Y * Z) % 4 !== 1) return `Volume ${X}×${Y}×${Z} = ${X * Y * Z} ≢ 1 (mod 4).`;
  if (X * Y * Z > 125) return "Box too large for count analysis (max 5×5×5). Use smaller dimensions.";
  return null;
}
