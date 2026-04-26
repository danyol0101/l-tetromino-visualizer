/**
 * Deficient tiling: Theorems 3.4, 3.5, Corollary 3.6
 *
 * Tiles a 3D rectangle with one cube removed.
 *
 * Conditions (Corollary 3.6):
 *   - All sides ≥ 3
 *   - xyz ≡ 1 (mod 4)
 *
 * Returns tiles + the missing cell.
 */

import type { Tile, Cell } from "./types";
import { resetTileCounter, nextTileId, tileColor } from "./types";
import { tileNonDeficientXYZ } from "./tiling";

function makeTile(cells: [Cell, Cell, Cell, Cell]): Tile {
  const id = nextTileId();
  return { id, cells, color: tileColor(id) };
}

// ---------------------------------------------------------------------------
// Tile non-deficient block with any axis being multiple of 4
// ---------------------------------------------------------------------------
function tileBlock(x: number, y: number, z: number, ox: number, oy: number, oz: number): Tile[] {
  if (z % 4 === 0 && x >= 2 && y >= 2) {
    return tileNonDeficientXYZ(x, y, z, ox, oy, oz);
  }
  if (x % 4 === 0 && y >= 2 && z >= 2) {
    // Permute x→z axis: tile y×z×x, then remap (cx,cy,cz)→(cz,cx,cy)
    const raw = tileNonDeficientXYZ(y, z, x, 0, 0, 0);
    return raw.map(t => ({
      ...t,
      cells: t.cells.map(([cx, cy, cz]) => [ox + cz, oy + cx, oz + cy] as Cell) as [Cell, Cell, Cell, Cell],
    }));
  }
  if (y % 4 === 0 && x >= 2 && z >= 2) {
    // Permute y→z axis: tile x×z×y, then remap (cx,cy,cz)→(cx,cz,cy)
    const raw = tileNonDeficientXYZ(x, z, y, 0, 0, 0);
    return raw.map(t => ({
      ...t,
      cells: t.cells.map(([cx, cy, cz]) => [ox + cx, oy + cz, oz + cy] as Cell) as [Cell, Cell, Cell, Cell],
    }));
  }
  throw new Error(`Cannot tile non-deficient ${x}×${y}×${z} block at (${ox},${oy},${oz})`);
}

// ---------------------------------------------------------------------------
// Deficient 3×3×1 in the XY plane, missing cell at center (ox+1, oy+1, oz)
// ---------------------------------------------------------------------------
function tileDeficient3x3xy(ox: number, oy: number, oz: number): { tiles: Tile[]; missing: Cell } {
  const p1 = makeTile([[ox+0,oy+0,oz],[ox+1,oy+0,oz],[ox+2,oy+0,oz],[ox+2,oy+1,oz]]);
  const p2 = makeTile([[ox+0,oy+1,oz],[ox+0,oy+2,oz],[ox+1,oy+2,oz],[ox+2,oy+2,oz]]);
  return { tiles: [p1, p2], missing: [ox+1, oy+1, oz] };
}

// ---------------------------------------------------------------------------
// Deficient 5×5×1 in XY plane, missing at center (ox+2, oy+2, oz)
// Tiling verified manually (see comments in original design doc)
// ---------------------------------------------------------------------------
function tileDeficient5x5xy(ox: number, oy: number, oz: number): { tiles: Tile[]; missing: Cell } {
  const z = oz;
  const p1 = makeTile([[ox+0,oy+0,z],[ox+1,oy+0,z],[ox+1,oy+1,z],[ox+1,oy+2,z]]);
  const p2 = makeTile([[ox+2,oy+0,z],[ox+3,oy+0,z],[ox+4,oy+0,z],[ox+4,oy+1,z]]);
  const p3 = makeTile([[ox+0,oy+1,z],[ox+0,oy+2,z],[ox+0,oy+3,z],[ox+1,oy+3,z]]);
  const p4 = makeTile([[ox+2,oy+1,z],[ox+3,oy+1,z],[ox+3,oy+2,z],[ox+3,oy+3,z]]);
  const p5 = makeTile([[ox+4,oy+2,z],[ox+4,oy+3,z],[ox+4,oy+4,z],[ox+3,oy+4,z]]);
  const p6 = makeTile([[ox+0,oy+4,z],[ox+1,oy+4,z],[ox+2,oy+4,z],[ox+2,oy+3,z]]);
  return { tiles: [p1,p2,p3,p4,p5,p6], missing: [ox+2, oy+2, z] };
}

// ---------------------------------------------------------------------------
// Deficient square of side ≡ 3 (mod 4) in XY plane at z=oz
// side = 3: use tileDeficient3x3xy (missing at center)
// side = 7,11,...: recursively decompose
// ---------------------------------------------------------------------------
function tileDeficientSquareMod3(side: number, ox: number, oy: number, oz: number): { tiles: Tile[]; missing: Cell } {
  if (side === 3) {
    return tileDeficient3x3xy(ox, oy, oz);
  }
  // side = 4m+3, inner = side-4 = 4(m-1)+3
  const inner = side - 4;
  const { tiles: innerTiles, missing } = tileDeficientSquareMod3(inner, ox, oy, oz);
  const tiles = [...innerTiles];
  // Right border strip: 4 × side × 1
  tiles.push(...tileBlock(4, side, 1, ox + inner, oy, oz));
  // Top border strip: inner × 4 × 1
  tiles.push(...tileBlock(inner, 4, 1, ox, oy + inner, oz));
  return { tiles, missing };
}

// ---------------------------------------------------------------------------
// Deficient square of side ≡ 1 (mod 4) in XY plane at z=oz
// side = 5: use tileDeficient5x5xy (missing at center)
// side = 9,13,...: recursively decompose
// ---------------------------------------------------------------------------
function tileDeficientSquareMod1(side: number, ox: number, oy: number, oz: number): { tiles: Tile[]; missing: Cell } {
  if (side === 5) {
    return tileDeficient5x5xy(ox, oy, oz);
  }
  // side = 4m+1, inner = side-4 = 4(m-1)+1
  const inner = side - 4;
  const { tiles: innerTiles, missing } = tileDeficientSquareMod1(inner, ox, oy, oz);
  const tiles = [...innerTiles];
  // Right border: 4×side×1
  tiles.push(...tileBlock(4, side, 1, ox + inner, oy, oz));
  // Top border: inner×4×1
  tiles.push(...tileBlock(inner, 4, 1, ox, oy + inner, oz));
  return { tiles, missing };
}

// ---------------------------------------------------------------------------
// Theorem 3.5: All sides ≡ 1 (mod 4), all ≥ 5
// x=4n+1, y=4m+1, z=4p+1, n,m,p ≥ 1
// ---------------------------------------------------------------------------
function tileAllMod1(x: number, y: number, z: number, ox: number, oy: number, oz: number): { tiles: Tile[]; missing: Cell } {
  // Ensure x ≥ y (so the deficient square is the smaller one)
  if (x < y) {
    const r = tileAllMod1(y, x, z, 0, 0, 0);
    return {
      tiles: r.tiles.map(t => ({
        ...t,
        cells: t.cells.map(([cx, cy, cz]) => [ox + cy, oy + cx, oz + cz] as Cell) as [Cell, Cell, Cell, Cell],
      })),
      missing: [ox + r.missing[1], oy + r.missing[0], oz + r.missing[2]],
    };
  }

  const tiles: Tile[] = [];
  const n = (x - 1) / 4;
  const m = (y - 1) / 4;
  const p = (z - 1) / 4;

  // Deficiently tile the (4m+1)×(4m+1)×1 layer at z=oz
  const { tiles: defTiles, missing } = tileDeficientSquareMod1(y, ox, oy, oz);
  tiles.push(...defTiles);

  // p layers of (4m+1)×(4m+1)×4 above
  for (let i = 0; i < p; i++) {
    tiles.push(...tileBlock(y, y, 4, ox, oy, oz + 1 + i * 4));
  }

  // (n-m) border strips of 4×(4m+1)×z to the right
  for (let i = 0; i < n - m; i++) {
    tiles.push(...tileBlock(4, y, z, ox + y + i * 4, oy, oz));
  }

  return { tiles, missing };
}

// ---------------------------------------------------------------------------
// Theorem 3.4: x ≡ 3 (mod 4), y ≡ 3 (mod 4), z ≡ 1 (mod 4)
// Normalize so x ≥ y
// ---------------------------------------------------------------------------
function tileTwoMod3OneZ(x: number, y: number, z: number, ox: number, oy: number, oz: number): { tiles: Tile[]; missing: Cell } {
  if (x < y) {
    const r = tileTwoMod3OneZ(y, x, z, 0, 0, 0);
    return {
      tiles: r.tiles.map(t => ({
        ...t,
        cells: t.cells.map(([cx, cy, cz]) => [ox + cy, oy + cx, oz + cz] as Cell) as [Cell, Cell, Cell, Cell],
      })),
      missing: [ox + r.missing[1], oy + r.missing[0], oz + r.missing[2]],
    };
  }

  const tiles: Tile[] = [];
  const n = (x - 3) / 4;
  const m = (y - 3) / 4;
  const p = (z - 1) / 4;

  // Deficient (y×y)^D layer at z=oz
  const { tiles: defTiles, missing } = tileDeficientSquareMod3(y, ox, oy, oz);
  tiles.push(...defTiles);

  // p layers of y×y×4 above
  for (let i = 0; i < p; i++) {
    tiles.push(...tileBlock(y, y, 4, ox, oy, oz + 1 + i * 4));
  }

  // (n-m) border strips of 4×y×z to the right
  for (let i = 0; i < n - m; i++) {
    tiles.push(...tileBlock(4, y, z, ox + y + i * 4, oy, oz));
  }

  return { tiles, missing };
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------
export function tileDeficient(x: number, y: number, z: number): { tiles: Tile[]; missing: Cell } {
  resetTileCounter();
  return tileDeficientAt(x, y, z, 0, 0, 0);
}

function tileDeficientAt(x: number, y: number, z: number, ox: number, oy: number, oz: number): { tiles: Tile[]; missing: Cell } {
  const xm = x % 4, ym = y % 4, zm = z % 4;

  // All sides ≡ 1 (mod 4)
  if (xm === 1 && ym === 1 && zm === 1) {
    return tileAllMod1(x, y, z, ox, oy, oz);
  }

  // Two sides ≡ 3 (mod 4), one ≡ 1 (mod 4) — normalize so z ≡ 1 (mod 4)
  if (xm === 3 && ym === 3 && zm === 1) {
    return tileTwoMod3OneZ(x, y, z, ox, oy, oz);
  }
  if (xm === 3 && zm === 3 && ym === 1) {
    // Swap y and z
    const r = tileTwoMod3OneZ(x, z, y, 0, 0, 0);
    return {
      tiles: r.tiles.map(t => ({
        ...t,
        cells: t.cells.map(([cx, cy, cz]) => [ox + cx, oy + cz, oz + cy] as Cell) as [Cell, Cell, Cell, Cell],
      })),
      missing: [ox + r.missing[0], oy + r.missing[2], oz + r.missing[1]],
    };
  }
  if (ym === 3 && zm === 3 && xm === 1) {
    // Swap x and y
    const r = tileTwoMod3OneZ(y, z, x, 0, 0, 0);
    return {
      tiles: r.tiles.map(t => ({
        ...t,
        cells: t.cells.map(([cx, cy, cz]) => [ox + cz, oy + cx, oz + cy] as Cell) as [Cell, Cell, Cell, Cell],
      })),
      missing: [ox + r.missing[2], oy + r.missing[0], oz + r.missing[1]],
    };
  }

  throw new Error(`Cannot deficiently tile ${x}×${y}×${z}: conditions not met`);
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
export function validateDeficient(x: number, y: number, z: number): string | null {
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
    return "Dimensions must be integers.";
  }
  if (x < 3 || y < 3 || z < 3) {
    return "All sides must be ≥ 3 for deficient tiling.";
  }
  const vol = x * y * z;
  if (vol % 4 !== 1) {
    return `Volume ${x}×${y}×${z} = ${vol} ≢ 1 (mod 4). Cannot be deficiently tiled.`;
  }
  const xm = x % 4, ym = y % 4, zm = z % 4;
  const allMod1 = xm === 1 && ym === 1 && zm === 1;
  const twoMod3 =
    (xm === 3 && ym === 3 && zm === 1) ||
    (xm === 3 && zm === 3 && ym === 1) ||
    (ym === 3 && zm === 3 && xm === 1);
  if (!allMod1 && !twoMod3) {
    return `Sides ${x},${y},${z} don't satisfy the modular conditions (need all ≡1 mod4, or two ≡3 mod4 and one ≡1 mod4).`;
  }
  return null;
}
