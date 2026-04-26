/**
 * Non-deficient tiling: Theorem 2.6
 *
 * The tile set L3 tiles an x×y×4z rectangle for integers x, y ≥ 2, z ≥ 1.
 *
 * Strategy:
 *   For each z-layer of thickness 4 (i.e., for k=0,1,...,z-1 tiling at oz + 4k):
 *     If x is even (or y is even, by symmetry):
 *       Decompose into (x/2) * y strips of size 2×1×4, tile each with tile2x1x4
 *     If both x and y are odd:
 *       Place C_(3,4) at the origin corner
 *       Fill remaining 2n×2m×4 (even×even) with 2×1×4 strips
 *       Fill border strips (2×1×4) along the edges
 */

import type { Tile, Offset } from "./types";
import { resetTileCounter } from "./types";
import { tile2x1x4, tile1x2x4, tileCorner3x4 } from "./base-cases";

// Tile a 2n×y×4 slab (x even) at given offset.
// Decomposed into n*y strips of 2×1×4.
function tileEvenX_Layer(x: number, y: number, offset: Offset): Tile[] {
  const [ox, oy, oz] = offset;
  const tiles: Tile[] = [];
  for (let i = 0; i < x; i += 2) {
    for (let j = 0; j < y; j++) {
      tiles.push(...tile2x1x4([ox + i, oy + j, oz]));
    }
  }
  return tiles;
}

// Tile a x×2m×4 slab (y even) at given offset.
function tileEvenY_Layer(x: number, y: number, offset: Offset): Tile[] {
  const [ox, oy, oz] = offset;
  const tiles: Tile[] = [];
  for (let i = 0; i < x; i++) {
    for (let j = 0; j < y; j += 2) {
      tiles.push(...tile1x2x4([ox + i, oy + j, oz]));
    }
  }
  return tiles;
}

// Tile a (2n+1)×(2m+1)×4 slab (both x and y odd) at given offset.
// Uses: C_(3,4) + 2n×2m×4 (even case) + border strips
function tileOddXOddY_Layer(x: number, y: number, offset: Offset): Tile[] {
  const [ox, oy, oz] = offset;
  const tiles: Tile[] = [];

  // C_(3,4) corner at origin (x=0..2, y=0..2 with 2×2 hole at top-right → bottom-left of remaining)
  // Actually tileCorner3x4 places the C_(3,4) with hole at (x=1..2, y=1..2)
  // = occupies: x=0..2, y=0..2 minus x=1..2, y=1..2
  // = x=0 full + x=1..2 at y=0
  tiles.push(...tileCorner3x4([ox, oy, oz]));

  // Fill the even×even core: x=0..2(n-1)+1 → from x=2 to x=x-1 (width 2n-1... hmm)
  // After C_(3,4) at corner (0..2 × 0..2 with hole), the remaining region is:
  //   Columns x=0..1, y=1..(y-1): rectangle 2×(y-1)×4
  //   Column x=2..(x-1), y=0..(y-1): rectangle (x-2)×y×4
  //   Wait, let me reconsider the decomposition from Figure 11 of the paper.
  //
  // From Figure 11 (x=2n+1, y=2m+1):
  //   C_(3,4) at bottom-left corner occupying x=0..2, y=0..2 with 2×2 hole.
  //   2n×2m×4 block (x=1..2n, y=1..2m) — the main even block (indices from 1)
  //   n-1 strips of 2×1×4 along y-direction (x=1..2n, width 2, y from... let me re-read)
  //   m-1 strips of 1×2×4 along x-direction
  //
  // Actually from the paper Figure 11 caption:
  //   a = C_(3,4)
  //   b = 2n×2m×4 block (the inner even×even block)
  //   c = (n-1) strips of 2×1×4 along x border  (actually "m-1" strips of 2×4×3 placed side-by-side horizontally...
  //       wait the paper is about x×y×4z not x×y×3 — let me re-read)
  //
  // From Theorem 2.6 Figure 11 (for the x=2n+1, y=2m+1 case in the xy×4 layer):
  //   - a = C_(3,4): occupies the 3×3×4 L-shape at bottom-left
  //     (x=0..2, y=0, z full) ∪ (x=0, y=1..2, z full) — L-shape footprint
  //   - 2n×2m×4 block: at x=1..2n, y=1..2m (0-indexed)
  //   - (m-1) additional 2×1×4 strips: at x=0..1, y=3..2m+1-1?
  //   - (n-1) additional 1×2×4 strips: at x=3..2n+1-1, y=0..1?
  //
  // Easier: just decompose as follows (simpler than Figure 11):
  //   Bottom row: y=0, x=0..x-1:
  //     - First 3 cells are part of C_(3,4) (x=0..2)
  //     - Remaining: x=3..(x-1), width = x-3 = 2n-2 = 2(n-1) → (n-1) strips of 2×1×4
  //   Left column: x=0, y=1..y-1:
  //     - First 2 cells (y=1,2) are part of C_(3,4) (x=0, y=1..2)
  //     - Remaining: y=3..(y-1), height = y-3 = 2m-2 = 2(m-1) → (m-1) strips of 1×2×4
  //   Inner block: x=1..(x-1), y=1..(y-1): size (x-1)×(y-1)×4 = 2n×2m×4 → even×even → tile with tileEvenX

  const n = (x - 1) / 2; // x = 2n+1
  const m = (y - 1) / 2; // y = 2m+1

  // Bottom row strips: x=3..x-1, y=0, width=2 each (n-1 strips)
  for (let i = 0; i < n - 1; i++) {
    tiles.push(...tile2x1x4([ox + 3 + 2 * i, oy + 0, oz]));
  }

  // Left column strips: x=0, y=3..y-1, height=2 each (m-1 strips)
  for (let j = 0; j < m - 1; j++) {
    tiles.push(...tile1x2x4([ox + 0, oy + 3 + 2 * j, oz]));
  }

  // Inner even×even block: x=1..x-1 (width 2n), y=1..y-1 (height 2m)
  tiles.push(...tileEvenX_Layer(2 * n, 2 * m, [ox + 1, oy + 1, oz]));

  return tiles;
}

// Tile a single x×y×4 layer (one "period" of z)
function tileSingleLayer(x: number, y: number, offset: Offset): Tile[] {
  if (x % 2 === 0) {
    return tileEvenX_Layer(x, y, offset);
  } else if (y % 2 === 0) {
    return tileEvenY_Layer(x, y, offset);
  } else {
    return tileOddXOddY_Layer(x, y, offset);
  }
}

// ---------------------------------------------------------------------------
// Main: tile x×y×z rectangle (z must be multiple of 4, x,y ≥ 2)
// ---------------------------------------------------------------------------
export function tileNonDeficient(x: number, y: number, z: number): Tile[] {
  resetTileCounter();
  return tileNonDeficientXYZ(x, y, z, 0, 0, 0);
}

// Internal version with offset, does NOT reset tile counter (used by deficient-tiling)
export function tileNonDeficientXYZ(x: number, y: number, z: number, ox: number, oy: number, oz: number): Tile[] {
  const tiles: Tile[] = [];
  const layers = z / 4;
  for (let k = 0; k < layers; k++) {
    tiles.push(...tileSingleLayer(x, y, [ox, oy, oz + k * 4]));
  }
  return tiles;
}

// Validate that the given dimensions satisfy Theorem 2.6
export function validateNonDeficient(x: number, y: number, z: number): string | null {
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
    return "Dimensions must be integers.";
  }
  if (x < 2 || y < 2 || z < 1) {
    return "Need x ≥ 2, y ≥ 2, z ≥ 1.";
  }
  if (z % 4 !== 0) {
    return `z = ${z} must be a multiple of 4 (e.g. 4, 8, 12, ...).`;
  }
  return null; // valid
}
