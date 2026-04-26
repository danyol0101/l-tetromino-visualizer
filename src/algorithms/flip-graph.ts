/**
 * Tiling flip graph for L-tetromino deficient tilings.
 *
 * Nodes = distinct tilings of a given deficient box.
 * Edges = "local moves": two tilings are adjacent if one can be obtained from
 *         the other by removing k tiles that cover a contiguous region and
 *         replacing them with a different arrangement of k tiles covering the
 *         same region.
 *
 * For L-tetrominoes the smallest non-trivial local move involves 2 tiles
 * (8-cell region that can be tiled in 2+ ways), though larger moves are
 * also common.
 *
 * Adjacency detection:
 *   Given tilings A and B, let diffA = tiles only in A, diffB = tiles only in B.
 *   A and B are adjacent iff:
 *     1. |diffA| = |diffB|  (same number of differing tiles — local move)
 *     2. ∪cells(diffA) = ∪cells(diffB) (the changed tiles cover the same cells)
 *
 * Designed to run inside a Web Worker.
 */

import type { Cell, Tile } from "./types";
import { dlxEnumerateAll } from "./dlx";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FlipGraphResult {
  dimensions: [number, number, number];
  missing: Cell;
  /** Number of tilings (nodes) */
  nodeCount: number;
  /** Adjacency list: edges[i] = sorted array of j-indices adjacent to i */
  edges: number[][];
  /** Layout positions after Fruchterman-Reingold */
  positions: { x: number; y: number }[];
  stats: FlipGraphStats;
}

export interface FlipGraphStats {
  nodeCount: number;
  edgeCount: number;
  minDegree: number;
  maxDegree: number;
  avgDegree: number;
  isConnected: boolean;
  components: number;
  /** Diameter of the largest component (−1 if not computed) */
  diameter: number;
}

export interface FlipGraphProgress {
  phase: "enumerating" | "building-edges" | "layout";
  tilingsDone?: number;
  edgesDone?: number;
  edgesTotal?: number;
  layoutIteration?: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Encode a tile as a sorted comma-separated string of cell indices. */
function tileKey(tile: Tile, Y: number, Z: number): string {
  return tile.cells
    .map(([x, y, z]) => x * Y * Z + y * Z + z)
    .sort((a, b) => a - b)
    .join(",");
}

/** Encode an entire tiling as a sorted set of tile keys. */
function tilingKey(tiles: Tile[], Y: number, Z: number): string {
  return tiles
    .map((t) => tileKey(t, Y, Z))
    .sort()
    .join("|");
}

// ── Main runner ───────────────────────────────────────────────────────────────

export function runFlipGraph(
  X: number,
  Y: number,
  Z: number,
  missing: Cell,
  maxTilings: number,
  onProgress: (p: FlipGraphProgress) => void,
  onComplete: (r: FlipGraphResult) => void,
  shouldStop: () => boolean,
): void {
  // Phase 1: Enumerate all tilings (up to maxTilings)
  onProgress({ phase: "enumerating", tilingsDone: 0 });

  const allTilings: Tile[][] = [];
  const seenKeys = new Set<string>();
  let truncated = false;

  dlxEnumerateAll(
    X, Y, Z, missing,
    (tiles) => {
      if (shouldStop() || allTilings.length >= maxTilings) {
        truncated = true;
        return false; // stop
      }
      const key = tilingKey(tiles, Y, Z);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        allTilings.push(tiles);
        if (allTilings.length % 50 === 0) {
          onProgress({ phase: "enumerating", tilingsDone: allTilings.length });
        }
      }
      return true; // continue
    },
    shouldStop,
  );

  if (shouldStop()) return;

  const N = allTilings.length;
  onProgress({ phase: "building-edges", tilingsDone: N, edgesDone: 0, edgesTotal: N });

  // Phase 2: Build adjacency by pairwise comparison
  // For each tiling, represent it as a Map from tileKey → set of cells (flat indices)
  const tilingCellSets: Set<string>[] = allTilings.map((tiles) =>
    new Set(tiles.map((t) => tileKey(t, Y, Z)))
  );

  const edges: number[][] = Array.from({ length: N }, () => []);

  for (let i = 0; i < N; i++) {
    if (shouldStop()) return;
    if (i % 20 === 0) onProgress({ phase: "building-edges", edgesDone: i, edgesTotal: N });

    for (let j = i + 1; j < N; j++) {
      if (areAdjacent(allTilings[i], allTilings[j], tilingCellSets[i], tilingCellSets[j], Y, Z)) {
        edges[i].push(j);
        edges[j].push(i);
      }
    }
  }

  if (shouldStop()) return;

  // Phase 3: Force-directed layout
  onProgress({ phase: "layout" });
  const positions = fruchtermanReingold(N, edges, onProgress, shouldStop);

  if (shouldStop()) return;

  const stats = computeStats(N, edges, allTilings, truncated);

  onComplete({
    dimensions: [X, Y, Z],
    missing,
    nodeCount: N,
    edges,
    positions,
    stats,
  });
}

// ── Adjacency check ───────────────────────────────────────────────────────────

function areAdjacent(
  a: Tile[],
  b: Tile[],
  keysA: Set<string>,
  keysB: Set<string>,
  Y: number,
  Z: number,
): boolean {
  // Find tiles only in A and only in B
  const onlyInA: Tile[] = a.filter((t) => !keysB.has(tileKey(t, Y, Z)));
  const onlyInB: Tile[] = b.filter((t) => !keysA.has(tileKey(t, Y, Z)));

  // Same count of differing tiles (local move preserves cell coverage)
  if (onlyInA.length !== onlyInB.length) return false;
  if (onlyInA.length === 0) return false; // identical tilings

  // The changed tiles must cover the exact same set of cells
  const cellsA = new Set<number>(
    onlyInA.flatMap((t) => t.cells.map(([x, y, z]) => x * Y * Z + y * Z + z))
  );
  const cellsB = new Set<number>(
    onlyInB.flatMap((t) => t.cells.map(([x, y, z]) => x * Y * Z + y * Z + z))
  );

  if (cellsA.size !== cellsB.size) return false;
  for (const c of cellsA) if (!cellsB.has(c)) return false;

  return true;
}

// ── Fruchterman-Reingold layout ───────────────────────────────────────────────

function fruchtermanReingold(
  N: number,
  edges: number[][],
  onProgress: (p: FlipGraphProgress) => void,
  shouldStop: () => boolean,
  iterations = 200,
  width = 800,
  height = 800,
): { x: number; y: number }[] {
  if (N === 0) return [];
  if (N === 1) return [{ x: width / 2, y: height / 2 }];

  // Initialize positions randomly on a circle
  const pos = Array.from({ length: N }, (_, i) => ({
    x: width / 2 + (width * 0.4) * Math.cos((2 * Math.PI * i) / N),
    y: height / 2 + (height * 0.4) * Math.sin((2 * Math.PI * i) / N),
  }));

  const area = width * height;
  const k = Math.sqrt(area / N); // optimal distance

  const fa = (d: number) => (d * d) / k;   // attractive force
  const fr = (d: number) => (k * k) / d;   // repulsive force

  let temp = width / 5; // initial temperature
  const cooling = temp / (iterations + 1);

  for (let iter = 0; iter < iterations; iter++) {
    if (shouldStop()) break;
    if (iter % 20 === 0) onProgress({ phase: "layout", layoutIteration: iter });

    const disp = Array.from({ length: N }, () => ({ x: 0, y: 0 }));

    // Repulsive forces (all pairs)
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const dx = pos[i].x - pos[j].x;
        const dy = pos[i].y - pos[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const f = fr(dist) / dist;
        disp[i].x += dx * f;
        disp[i].y += dy * f;
        disp[j].x -= dx * f;
        disp[j].y -= dy * f;
      }
    }

    // Attractive forces (edges)
    for (let i = 0; i < N; i++) {
      for (const j of edges[i]) {
        if (j <= i) continue; // process each edge once
        const dx = pos[i].x - pos[j].x;
        const dy = pos[i].y - pos[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const f = fa(dist) / dist;
        disp[i].x -= dx * f;
        disp[i].y -= dy * f;
        disp[j].x += dx * f;
        disp[j].y += dy * f;
      }
    }

    // Limit displacement by temperature, apply to positions
    for (let i = 0; i < N; i++) {
      const d = Math.sqrt(disp[i].x ** 2 + disp[i].y ** 2) || 0.01;
      const scale = Math.min(d, temp) / d;
      pos[i].x = Math.max(10, Math.min(width - 10, pos[i].x + disp[i].x * scale));
      pos[i].y = Math.max(10, Math.min(height - 10, pos[i].y + disp[i].y * scale));
    }

    temp -= cooling;
  }

  return pos;
}

// ── Stats ─────────────────────────────────────────────────────────────────────

function computeStats(
  N: number,
  edges: number[][],
  _tilings: Tile[][],
  _truncated: boolean,
): FlipGraphStats {
  let edgeCount = 0;
  let minDeg = Infinity, maxDeg = 0, degSum = 0;

  for (let i = 0; i < N; i++) {
    const d = edges[i].length;
    edgeCount += d;
    if (d < minDeg) minDeg = d;
    if (d > maxDeg) maxDeg = d;
    degSum += d;
  }
  edgeCount /= 2; // each edge counted twice

  if (N === 0) {
    return { nodeCount: 0, edgeCount: 0, minDegree: 0, maxDegree: 0, avgDegree: 0,
             isConnected: true, components: 0, diameter: 0 };
  }

  const avgDeg = N > 0 ? degSum / N : 0;

  // BFS to find connected components and diameter of largest component
  const visited = new Uint8Array(N);
  let components = 0;
  let diameter = 0;

  for (let start = 0; start < N; start++) {
    if (visited[start]) continue;
    components++;

    // BFS from this component
    const queue: number[] = [start];
    const dist: number[] = new Array(N).fill(-1);
    dist[start] = 0;
    visited[start] = 1;
    let qi = 0;
    let maxDist = 0;

    while (qi < queue.length) {
      const u = queue[qi++];
      for (const v of edges[u]) {
        if (dist[v] === -1) {
          dist[v] = dist[u] + 1;
          visited[v] = 1;
          queue.push(v);
          if (dist[v] > maxDist) maxDist = dist[v];
        }
      }
    }

    // Approximate diameter: BFS from farthest node
    const farthest = dist.indexOf(maxDist);
    const dist2 = new Array(N).fill(-1);
    const q2: number[] = [farthest];
    dist2[farthest] = 0;
    let qi2 = 0, compDiam = 0;
    while (qi2 < q2.length) {
      const u = q2[qi2++];
      for (const v of edges[u]) {
        if (dist2[v] === -1) {
          dist2[v] = dist2[u] + 1;
          q2.push(v);
          if (dist2[v] > compDiam) compDiam = dist2[v];
        }
      }
    }
    if (compDiam > diameter) diameter = compDiam;
  }

  return {
    nodeCount: N,
    edgeCount,
    minDegree: N > 0 ? minDeg : 0,
    maxDegree: maxDeg,
    avgDegree: avgDeg,
    isConnected: components === 1,
    components,
    diameter,
  };
}

export function validateFlipGraph(X: number, Y: number, Z: number): string | null {
  if (X < 3 || Y < 3 || Z < 3) return "All sides must be ≥ 3.";
  if ((X * Y * Z) % 4 !== 1) return `Volume ${X}×${Y}×${Z} = ${X * Y * Z} ≢ 1 (mod 4).`;
  if (X * Y * Z > 45) return "Box too large for flip-graph analysis (try 3×3×5 or 3×5×3).";
  return null;
}
