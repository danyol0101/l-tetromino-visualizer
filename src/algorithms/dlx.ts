/**
 * Dancing Links (DLX / Algorithm X) exact cover solver for L-tetromino deficient tiling.
 *
 * Exact cover formulation:
 *   Columns = one per cell in the box, excluding the missing cell  (N−1 columns)
 *   Rows    = one per valid L-tetromino placement (covers exactly 4 columns)
 *
 * Struct-of-arrays layout for cache efficiency:
 *   L/R/U/D  — doubly-linked list pointers (node indices)
 *   C        — column-header node index for each data node
 *   S        — column size (meaningful only on column-header nodes)
 *   rowId    — placement index for each data node (−1 for headers)
 *
 * Exports:
 *   dlxFindOne        — first solution as Tile[] (fast replacement for backtracker)
 *   dlxCountAll       — count all distinct tilings with optional progress callback
 *   dlxEnumerateAll   — enumerate all tilings, calling back for each one
 */

import type { Cell, Tile } from "./types";
import { tileColor } from "./types";
import { ANCHORED_ORIENTATIONS } from "./l-tet-orientations";

// ── Types ────────────────────────────────────────────────────────────────────

interface DLXMatrix {
  L: Int32Array;
  R: Int32Array;
  U: Int32Array;
  D: Int32Array;
  C: Int32Array;          // column-header node index for each node
  S: Int32Array;          // column sizes (valid on header nodes only)
  rowId: Int32Array;      // placement row index per node (−1 on headers)
  cellsForRow: Cell[][];  // cellsForRow[i] = 4 [x,y,z] cells for placement i
}

// ── Matrix builder ───────────────────────────────────────────────────────────

function buildMatrix(X: number, Y: number, Z: number, missing: Cell): DLXMatrix | null {
  const [mx, my, mz] = missing;
  const N = X * Y * Z;
  const flatOf = (x: number, y: number, z: number) => x * Y * Z + y * Z + z;
  const missingFlat = flatOf(mx, my, mz);

  // Map flat cell index → DLX column index (0-based), skip missing cell
  const flatToCol = new Int32Array(N).fill(-1);
  let numCols = 0;
  for (let i = 0; i < N; i++) {
    if (i !== missingFlat) flatToCol[i] = numCols++;
  }
  // numCols === N − 1

  // ── Generate valid placements ──────────────────────────────────────────────
  const seenKeys = new Set<string>();
  const placements: { cols: number[]; cells: Cell[] }[] = [];

  for (let x = 0; x < X; x++) {
    for (let y = 0; y < Y; y++) {
      for (let z = 0; z < Z; z++) {
        for (const offsets of ANCHORED_ORIENTATIONS) {
          const cols: number[] = [];
          const cells: Cell[] = [];
          let valid = true;

          for (const [dx, dy, dz] of offsets) {
            const cx = x + dx, cy = y + dy, cz = z + dz;
            if (cx < 0 || cx >= X || cy < 0 || cy >= Y || cz < 0 || cz >= Z) {
              valid = false; break;
            }
            const fi = flatOf(cx, cy, cz);
            if (fi === missingFlat) { valid = false; break; }
            cols.push(flatToCol[fi]);
            cells.push([cx, cy, cz]);
          }

          if (!valid) continue;

          // Deduplicate: each 4-cell set generated up to 4× (once per anchor)
          const key = cols.slice().sort((a, b) => a - b).join(",");
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            placements.push({ cols, cells });
          }
        }
      }
    }
  }

  // ── Allocate DLX arrays ───────────────────────────────────────────────────
  const totalNodes = 1 + numCols + placements.length * 4 + 8;
  const L = new Int32Array(totalNodes);
  const R = new Int32Array(totalNodes);
  const U = new Int32Array(totalNodes);
  const D = new Int32Array(totalNodes);
  const C = new Int32Array(totalNodes);
  const S = new Int32Array(totalNodes);
  const rowId = new Int32Array(totalNodes).fill(-1);
  let nodeCount = 0;

  // Root node (index 0)
  const ROOT = nodeCount++;
  L[ROOT] = ROOT; R[ROOT] = ROOT;
  U[ROOT] = ROOT; D[ROOT] = ROOT;
  C[ROOT] = ROOT;

  // Column-header nodes (indices 1 … numCols)
  for (let c = 0; c < numCols; c++) {
    const h = nodeCount++; // h === c + 1
    U[h] = h; D[h] = h;   // vertical: self-loop initially
    C[h] = h; S[h] = 0;
    // Append to horizontal header list (before ROOT)
    const prev = L[ROOT];
    R[prev] = h; L[h] = prev;
    R[h] = ROOT; L[ROOT] = h;
  }

  // Data nodes for each placement row
  const cellsForRow: Cell[][] = [];
  for (let pi = 0; pi < placements.length; pi++) {
    const { cols, cells } = placements[pi];
    cellsForRow.push(cells);

    let firstInRow = -1, prevInRow = -1;
    for (let k = 0; k < 4; k++) {
      const h = cols[k] + 1; // column header node
      const n = nodeCount++;

      C[n] = h;
      rowId[n] = pi;

      // Vertical: insert above the column header (at the bottom of the list)
      const above = U[h];
      D[above] = n; U[n] = above;
      D[n] = h;     U[h] = n;
      S[h]++;

      // Horizontal: link into this row's circular list
      if (firstInRow === -1) {
        firstInRow = n;
        L[n] = n; R[n] = n;
      } else {
        L[n] = prevInRow;
        R[prevInRow] = n;
        R[n] = firstInRow;
        L[firstInRow] = n;
      }
      prevInRow = n;
    }
  }

  return { L, R, U, D, C, S, rowId, cellsForRow };
}

// ── DLX operations ───────────────────────────────────────────────────────────

function cover(m: DLXMatrix, c: number): void {
  const { L, R, U, D, C, S } = m;
  R[L[c]] = R[c];
  L[R[c]] = L[c];
  for (let i = D[c]; i !== c; i = D[i]) {
    for (let j = R[i]; j !== i; j = R[j]) {
      U[D[j]] = U[j];
      D[U[j]] = D[j];
      S[C[j]]--;
    }
  }
}

function uncover(m: DLXMatrix, c: number): void {
  const { L, R, U, D, C, S } = m;
  for (let i = U[c]; i !== c; i = U[i]) {
    for (let j = L[i]; j !== i; j = L[j]) {
      S[C[j]]++;
      U[D[j]] = j;
      D[U[j]] = j;
    }
  }
  R[L[c]] = c;
  L[R[c]] = c;
}

/** S-heuristic: choose the column with fewest nodes (minimum branching factor). */
function chooseCol(m: DLXMatrix): number {
  let best = -1, bestS = Infinity;
  for (let c = m.R[0]; c !== 0; c = m.R[c]) {
    if (m.S[c] < bestS) {
      bestS = m.S[c];
      best = c;
      if (bestS === 0) break; // infeasible branch — will terminate immediately
    }
  }
  return best;
}

/**
 * Core DLX search.
 * @param callback  Called with each solution (row-index array).
 *                  Return true to stop searching, false to continue.
 * @param shouldStop  External stop signal (checked on every recursive call).
 * @returns true if search was terminated early (stop signal or callback returned true).
 */
function search(
  m: DLXMatrix,
  solution: number[],
  callback: (sol: number[]) => boolean,
  shouldStop: () => boolean,
): boolean {
  if (shouldStop()) return true;

  // All columns covered → valid solution
  if (m.R[0] === 0) return callback(solution);

  const c = chooseCol(m);
  if (c === -1 || m.S[c] === 0) return false; // infeasible

  cover(m, c);

  for (let r = m.D[c]; r !== c; r = m.D[r]) {
    solution.push(m.rowId[r]);

    // Cover all other columns touched by this row
    for (let j = m.R[r]; j !== r; j = m.R[j]) cover(m, m.C[j]);

    const stop = search(m, solution, callback, shouldStop);

    // Uncover in reverse order
    for (let j = m.L[r]; j !== r; j = m.L[j]) uncover(m, m.C[j]);

    solution.pop();

    if (stop) { uncover(m, c); return true; }
  }

  uncover(m, c);
  return false;
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Find ONE tiling of the deficient box (X×Y×Z minus `missing`).
 * Returns null if no tiling exists.
 * Much faster than the backtracking solver.
 */
export function dlxFindOne(
  X: number, Y: number, Z: number, missing: Cell
): { tiles: Tile[] } | null {
  const m = buildMatrix(X, Y, Z, missing);
  if (!m) return null;

  let found: { tiles: Tile[] } | null = null;
  let tileIdx = 0;

  search(m, [], (sol) => {
    found = {
      tiles: sol.map((rowIdx) => {
        const id = ++tileIdx;
        return {
          id,
          color: tileColor(id),
          cells: m.cellsForRow[rowIdx] as [Cell, Cell, Cell, Cell],
        };
      }),
    };
    return true; // stop after first solution
  }, () => false);

  return found;
}

/**
 * Count ALL distinct tilings of the deficient box.
 * @param onProgress  Called every `progressInterval` solutions with the running count.
 * @param shouldStop  If provided and returns true, counting stops early.
 * @returns Number of tilings found (may be incomplete if stopped early).
 */
export function dlxCountAll(
  X: number,
  Y: number,
  Z: number,
  missing: Cell,
  onProgress?: (count: number) => void,
  shouldStop?: () => boolean,
  progressInterval = 500,
): number {
  const m = buildMatrix(X, Y, Z, missing);
  if (!m) return 0;

  let count = 0;
  const stop = shouldStop ?? (() => false);

  search(m, [], (_sol) => {
    count++;
    if (onProgress && count % progressInterval === 0) onProgress(count);
    return false; // always continue
  }, stop);

  onProgress?.(count);
  return count;
}

/**
 * Enumerate ALL tilings, calling `onTiling` for each one.
 * Return false from `onTiling` to stop early.
 */
export function dlxEnumerateAll(
  X: number,
  Y: number,
  Z: number,
  missing: Cell,
  onTiling: (tiles: Tile[]) => boolean,
  shouldStop?: () => boolean,
): void {
  const m = buildMatrix(X, Y, Z, missing);
  if (!m) return;

  let tileIdx = 0;
  const stop = shouldStop ?? (() => false);

  search(m, [], (sol) => {
    const tiles: Tile[] = sol.map((rowIdx) => {
      const id = ++tileIdx;
      return {
        id,
        color: tileColor(id),
        cells: m.cellsForRow[rowIdx] as [Cell, Cell, Cell, Cell],
      };
    });
    return !onTiling(tiles); // stop = !continue
  }, stop);
}

/**
 * Return the number of valid L-tet placements in this box (excluding missing cell).
 * Useful for understanding problem complexity before counting.
 */
export function countPlacements(X: number, Y: number, Z: number, missing: Cell): number {
  const m = buildMatrix(X, Y, Z, missing);
  return m ? m.cellsForRow.length : 0;
}
