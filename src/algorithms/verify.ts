/**
 * Verifies that a tiling is correct:
 * 1. Every cell in the box is covered exactly once (except the missing cell for deficient)
 * 2. Each tile is a valid 3D L-tetromino shape
 */

import type { Tile, Cell } from "./types";

// Check if 4 cells form a valid 3D L-tetromino.
// An L-tetromino: 3 cells collinear + 1 cell adjacent to one end, perpendicular.
export function isValidLTet(cells: [Cell, Cell, Cell, Cell]): boolean {
  // Try all permutations of choosing the 3 collinear cells + 1 corner
  const perms = permutations4();
  for (const [a, b, c, d] of perms) {
    const ca = cells[a], cb = cells[b], cc = cells[c], cd = cells[d];
    // Check ca,cb,cc are collinear and equally spaced (unit steps)
    if (isCollinear(ca, cb, cc)) {
      // cd must be adjacent to ca or cc (the ends of the line)
      if (isAdjacent(cd, ca) || isAdjacent(cd, cc)) {
        // cd must not be on the line (not collinear with ca,cb,cc)
        if (!onLine(ca, cc, cd)) {
          return true;
        }
      }
    }
  }
  return false;
}

function isCollinear(a: Cell, b: Cell, c: Cell): boolean {
  // Check that a,b,c are equally spaced in exactly one direction
  // a→b and b→c must be the same unit vector
  const ab = [b[0]-a[0], b[1]-a[1], b[2]-a[2]];
  const bc = [c[0]-b[0], c[1]-b[1], c[2]-b[2]];
  return ab[0] === bc[0] && ab[1] === bc[1] && ab[2] === bc[2] &&
    (Math.abs(ab[0]) + Math.abs(ab[1]) + Math.abs(ab[2]) === 1);
}

function isAdjacent(a: Cell, b: Cell): boolean {
  const d = Math.abs(a[0]-b[0]) + Math.abs(a[1]-b[1]) + Math.abs(a[2]-b[2]);
  return d === 1;
}

function onLine(start: Cell, end: Cell, p: Cell): boolean {
  // Is p on the line segment from start to end (inclusive)?
  const dx = end[0]-start[0], dy = end[1]-start[1], dz = end[2]-start[2];
  const ex = p[0]-start[0],   ey = p[1]-start[1],   ez = p[2]-start[2];
  // p = start + t*(end-start) for some t; check cross product = 0 and t in [0,1]
  if (dx === 0 && dy === 0) return ex === 0 && ey === 0 && ez >= 0 && ez <= dz;
  if (dx === 0 && dz === 0) return ex === 0 && ez === 0 && ey >= 0 && ey <= dy;
  if (dy === 0 && dz === 0) return ey === 0 && ez === 0 && ex >= 0 && ex <= dx;
  return false;
}

// All 24 permutations of indices 0,1,2,3
function permutations4(): number[][] {
  const result: number[][] = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) if (j !== i)
      for (let k = 0; k < 4; k++) if (k !== i && k !== j)
        for (let l = 0; l < 4; l++) if (l !== i && l !== j && l !== k)
          result.push([i, j, k, l]);
  return result;
}

export interface VerifyResult {
  valid: boolean;
  errors: string[];
  tileCount: number;
  coveredCells: number;
  expectedCells: number;
}

export function verifyTiling(
  tiles: Tile[],
  dimensions: [number, number, number],
  missingCell: Cell | null
): VerifyResult {
  const [X, Y, Z] = dimensions;
  const errors: string[] = [];
  const coverage = new Map<string, number[]>(); // cell → tile IDs covering it

  for (const tile of tiles) {
    // Check shape validity
    if (!isValidLTet(tile.cells)) {
      errors.push(`Tile ${tile.id} is not a valid L-tetromino: cells ${JSON.stringify(tile.cells)}`);
    }
    // Track coverage
    for (const [x, y, z] of tile.cells) {
      // Check bounds
      if (x < 0 || x >= X || y < 0 || y >= Y || z < 0 || z >= Z) {
        errors.push(`Tile ${tile.id} has cell [${x},${y},${z}] out of bounds (${X}×${Y}×${Z})`);
        continue;
      }
      const key = `${x},${y},${z}`;
      if (!coverage.has(key)) coverage.set(key, []);
      coverage.get(key)!.push(tile.id);
    }
  }

  // Check no overlaps
  for (const [key, ids] of coverage) {
    if (ids.length > 1) {
      errors.push(`Cell [${key}] covered by multiple tiles: ${ids.join(', ')}`);
    }
  }

  // Check missing cell is not covered
  if (missingCell) {
    const [mx, my, mz] = missingCell;
    const key = `${mx},${my},${mz}`;
    if (coverage.has(key)) {
      errors.push(`Missing cell [${key}] is covered by tile ${coverage.get(key)![0]}`);
    }
  }

  // Check all cells are covered (except missing)
  const expectedCells = X * Y * Z - (missingCell ? 1 : 0);
  const coveredCells = coverage.size;
  if (coveredCells !== expectedCells) {
    // Find some uncovered cells
    let uncoveredCount = 0;
    const examples: string[] = [];
    for (let x = 0; x < X && uncoveredCount < 5; x++) {
      for (let y = 0; y < Y && uncoveredCount < 5; y++) {
        for (let z = 0; z < Z && uncoveredCount < 5; z++) {
          const key = `${x},${y},${z}`;
          const isMissing = missingCell && x === missingCell[0] && y === missingCell[1] && z === missingCell[2];
          if (!coverage.has(key) && !isMissing) {
            examples.push(`[${key}]`);
            uncoveredCount++;
          }
        }
      }
    }
    errors.push(`Expected ${expectedCells} cells covered, got ${coveredCells}. Uncovered examples: ${examples.join(', ')}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    tileCount: tiles.length,
    coveredCells,
    expectedCells,
  };
}
