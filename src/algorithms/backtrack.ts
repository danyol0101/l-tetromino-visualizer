/**
 * Backtracking solver for L-tetromino deficient tiling.
 *
 * Given a 3D box of dimensions x×y×z with one cell removed (missingCell),
 * determines whether the remaining cells can be tiled by 3D L-tetrominoes.
 *
 * Returns the tiling (array of Tiles) if one exists, null if impossible,
 * or "timeout" if the time limit is exceeded.
 *
 * Algorithm: backtracking with "first uncovered cell" heuristic.
 * - Scan cells in lexicographic order (x, y, z)
 * - Find the first empty cell
 * - Try all L-tetromino placements that cover that cell (using ANCHORED_ORIENTATIONS)
 * - Place, recurse, unplace on backtrack
 */

import type { Cell, Tile } from "./types";
import { nextTileId, tileColor } from "./types";
import { ANCHORED_ORIENTATIONS } from "./l-tet-orientations";

export type SolveResult = { tiles: Tile[] } | null | "timeout";

// Main entry point
export function solveTiling(
  X: number,
  Y: number,
  Z: number,
  missing: Cell,
  timeLimitMs = 5000
): SolveResult {
  const [mx, my, mz] = missing;

  // occupancy grid: true = occupied
  const grid = new Uint8Array(X * Y * Z);
  const idx = (x: number, y: number, z: number) => x * Y * Z + y * Z + z;

  // Mark missing cell as occupied (so backtracker skips it)
  grid[idx(mx, my, mz)] = 1;

  // Tile placements so far (for building the result)
  const placed: Array<[number, number, number, number, number, number, number, number, number, number, number, number]> = [];
  // Each entry: [x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3]

  const deadline = Date.now() + timeLimitMs;
  let timedOut = false;

  function backtrack(): boolean {
    // Timeout check (every ~100 calls to avoid overhead)
    if (Date.now() > deadline) {
      timedOut = true;
      return false;
    }

    // Find first empty cell
    let fx = -1, fy = -1, fz = -1;
    outer: for (let x = 0; x < X; x++) {
      for (let y = 0; y < Y; y++) {
        for (let z = 0; z < Z; z++) {
          if (!grid[idx(x, y, z)]) {
            fx = x; fy = y; fz = z;
            break outer;
          }
        }
      }
    }

    // No empty cells → success!
    if (fx === -1) return true;

    // Try all L-tet placements covering (fx, fy, fz)
    for (const offsets of ANCHORED_ORIENTATIONS) {
      // Compute actual cells
      const cells: [number, number, number][] = offsets.map(([dx, dy, dz]) => [
        fx + dx, fy + dy, fz + dz,
      ]);

      // Check bounds and occupancy
      let valid = true;
      for (const [cx, cy, cz] of cells) {
        if (cx < 0 || cx >= X || cy < 0 || cy >= Y || cz < 0 || cz >= Z || grid[idx(cx, cy, cz)]) {
          valid = false;
          break;
        }
      }
      if (!valid) continue;

      // Place
      for (const [cx, cy, cz] of cells) grid[idx(cx, cy, cz)] = 1;
      placed.push([
        cells[0][0], cells[0][1], cells[0][2],
        cells[1][0], cells[1][1], cells[1][2],
        cells[2][0], cells[2][1], cells[2][2],
        cells[3][0], cells[3][1], cells[3][2],
      ]);

      if (backtrack()) return true;

      // Unplace
      placed.pop();
      for (const [cx, cy, cz] of cells) grid[idx(cx, cy, cz)] = 0;

      if (timedOut) return false;
    }

    return false;
  }

  const found = backtrack();

  if (timedOut) return "timeout";
  if (!found) return null;

  // Build Tile objects from placed data
  const tiles: Tile[] = placed.map((p) => {
    const id = nextTileId();
    return {
      id,
      color: tileColor(id),
      cells: [
        [p[0], p[1], p[2]],
        [p[3], p[4], p[5]],
        [p[6], p[7], p[8]],
        [p[9], p[10], p[11]],
      ] as [Cell, Cell, Cell, Cell],
    };
  });

  return { tiles };
}

/**
 * Quick feasibility check: does the 4-coloring necessary condition hold?
 * Color each cell (x+y+z) mod 4. In a full x×y×z box, count cells of each color.
 * After removing 'missing', the remaining counts must all be equal (= volume/4).
 *
 * Note: NOT all L-tetrominoes cover one cell of each color, so this is not
 * a complete invariant. But it is a quick pre-filter.
 *
 * Actually, a better necessary condition: volume - 1 must be divisible by 4.
 * (This is always true when xyz ≡ 1 mod 4, which we validate upstream.)
 *
 * Returns false if we can quickly prove the configuration is NOT tileable.
 */
export function quickFeasibilityCheck(X: number, Y: number, Z: number, _missing: Cell): boolean {
  // Necessary: (X*Y*Z - 1) % 4 === 0
  return (X * Y * Z) % 4 === 1;
}

/**
 * Classify a cell's position type within a box.
 */
export type PositionType = "corner" | "edge" | "face" | "interior";

export function classifyPosition(x: number, y: number, z: number, X: number, Y: number, Z: number): PositionType {
  const onX = x === 0 || x === X - 1;
  const onY = y === 0 || y === Y - 1;
  const onZ = z === 0 || z === Z - 1;
  const faceCount = (onX ? 1 : 0) + (onY ? 1 : 0) + (onZ ? 1 : 0);
  if (faceCount === 3) return "corner";
  if (faceCount === 2) return "edge";
  if (faceCount === 1) return "face";
  return "interior";
}
