/**
 * Experiment runner: tests all possible missing cell positions for a given box,
 * collecting which ones are tileable by L-tetrominoes.
 *
 * Designed to run inside a Web Worker (no DOM access).
 */

import type { Cell } from "./types";
import { resetTileCounter } from "./types";
import { solveTiling, classifyPosition, type PositionType } from "./backtrack";

export type CellStatus = "tileable" | "not-tileable" | "timeout" | "pending";

export interface ExperimentStats {
  totalCells: number;
  tileableCells: number;
  notTileableCells: number;
  timedOutCells: number;
  fraction: number;
  byPositionType: Record<PositionType, { total: number; tileable: number; notTileable: number }>;
  observations: string[];
}

export interface ExperimentResult {
  dimensions: [number, number, number];
  /** Flat array indexed [x * Y * Z + y * Z + z] */
  statuses: CellStatus[];
  stats: ExperimentStats;
}

export interface ExperimentProgress {
  done: number;
  total: number;
  lastCell: Cell;
  lastStatus: CellStatus;
}

/**
 * Run the experiment synchronously (meant to be called from a Worker).
 * Reports progress via callback after each cell.
 */
export function runExperiment(
  X: number,
  Y: number,
  Z: number,
  timeLimitPerCell: number,
  onProgress: (progress: ExperimentProgress) => void,
  onComplete: (result: ExperimentResult) => void,
  shouldStop: () => boolean
): void {
  const total = X * Y * Z;
  const statuses: CellStatus[] = new Array(total).fill("pending");
  const idx = (x: number, y: number, z: number) => x * Y * Z + y * Z + z;

  let done = 0;

  for (let x = 0; x < X; x++) {
    for (let y = 0; y < Y; y++) {
      for (let z = 0; z < Z; z++) {
        if (shouldStop()) return;

        resetTileCounter();
        const missing: Cell = [x, y, z];
        const result = solveTiling(X, Y, Z, missing, timeLimitPerCell);

        let status: CellStatus;
        if (result === "timeout") status = "timeout";
        else if (result === null) status = "not-tileable";
        else status = "tileable";

        statuses[idx(x, y, z)] = status;
        done++;

        onProgress({ done, total, lastCell: missing, lastStatus: status });
      }
    }
  }

  onComplete({
    dimensions: [X, Y, Z],
    statuses,
    stats: computeStats(X, Y, Z, statuses),
  });
}

function computeStats(X: number, Y: number, Z: number, statuses: CellStatus[]): ExperimentStats {
  const idx = (x: number, y: number, z: number) => x * Y * Z + y * Z + z;

  let tileable = 0, notTileable = 0, timedOut = 0;
  const byType: Record<PositionType, { total: number; tileable: number; notTileable: number }> = {
    corner:   { total: 0, tileable: 0, notTileable: 0 },
    edge:     { total: 0, tileable: 0, notTileable: 0 },
    face:     { total: 0, tileable: 0, notTileable: 0 },
    interior: { total: 0, tileable: 0, notTileable: 0 },
  };

  for (let x = 0; x < X; x++) {
    for (let y = 0; y < Y; y++) {
      for (let z = 0; z < Z; z++) {
        const s = statuses[idx(x, y, z)];
        const pt = classifyPosition(x, y, z, X, Y, Z);
        byType[pt].total++;
        if (s === "tileable") { tileable++; byType[pt].tileable++; }
        else if (s === "not-tileable") { notTileable++; byType[pt].notTileable++; }
        else if (s === "timeout") timedOut++;
      }
    }
  }

  const total = X * Y * Z;
  const observations = generateObservations(byType, tileable, notTileable, total, X, Y, Z);

  return {
    totalCells: total,
    tileableCells: tileable,
    notTileableCells: notTileable,
    timedOutCells: timedOut,
    fraction: tileable / (tileable + notTileable || 1),
    byPositionType: byType,
    observations,
  };
}

function generateObservations(
  byType: Record<PositionType, { total: number; tileable: number; notTileable: number }>,
  tileable: number,
  _notTileable: number,
  total: number,
  X: number, Y: number, Z: number
): string[] {
  const obs: string[] = [];

  if (tileable === total) {
    obs.push("🎯 ALL positions are tileable! The open question is answered YES for this box.");
  } else if (tileable === 0) {
    obs.push("⚠️ No positions are tileable (unexpected — check box validity).");
  } else {
    const pct = Math.round(100 * tileable / total);
    obs.push(`${pct}% of positions (${tileable}/${total}) are tileable.`);
  }

  // Corner analysis
  const c = byType.corner;
  if (c.total > 0) {
    if (c.tileable === 0) obs.push("🔴 No corner positions are tileable.");
    else if (c.tileable === c.total) obs.push("✅ All corner positions are tileable.");
    else obs.push(`Corners: ${c.tileable}/${c.total} tileable.`);
  }

  // Edge analysis
  const e = byType.edge;
  if (e.total > 0) {
    if (e.tileable === 0) obs.push("🔴 No edge positions are tileable.");
    else if (e.tileable === e.total) obs.push("✅ All edge positions are tileable.");
    else obs.push(`Edges: ${e.tileable}/${e.total} tileable.`);
  }

  // Face analysis
  const f = byType.face;
  if (f.total > 0) {
    if (f.tileable === 0) obs.push("🔴 No face positions are tileable.");
    else if (f.tileable === f.total) obs.push("✅ All face (non-edge) positions are tileable.");
    else obs.push(`Face cells: ${f.tileable}/${f.total} tileable.`);
  }

  // Interior analysis
  const i = byType.interior;
  if (i.total > 0) {
    if (i.tileable === i.total) obs.push("✅ All interior positions are tileable.");
    else obs.push(`Interior: ${i.tileable}/${i.total} tileable.`);
  }

  // Symmetry hint
  if (X === Y && Y === Z) {
    obs.push(`ℹ️ Box is cubic (${X}×${Y}×${Z}) — check if tileable positions have cubic symmetry.`);
  }

  return obs;
}

export function validateExperiment(X: number, Y: number, Z: number): string | null {
  if (X < 3 || Y < 3 || Z < 3) return "All sides must be ≥ 3.";
  if ((X * Y * Z) % 4 !== 1) return `Volume ${X}×${Y}×${Z} = ${X*Y*Z} ≢ 1 (mod 4).`;
  if (X * Y * Z > 343) return "Box too large for browser experiment (max ~7×7×7). Use smaller dimensions.";
  return null;
}
