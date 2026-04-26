/**
 * Base case tilings following the paper's constructions.
 *
 * All functions return an array of Tiles placed with their cells in
 * absolute coordinates, given an offset [ox, oy, oz] into the parent grid.
 *
 * The L-tetromino in 3D has 24 orientations. We hardcode the shapes used
 * in the paper's specific constructions.
 */

import type { Tile, Offset, Cell } from "./types";
import { nextTileId, tileColor, shiftTile } from "./types";

function makeTile(cells: [Cell, Cell, Cell, Cell]): Tile {
  const id = nextTileId();
  return { id, cells, color: tileColor(id) };
}

// ---------------------------------------------------------------------------
// 2×4×1 slab tiling (from 2D L-tetromino result, Theorem 1.1 in paper)
// Tiles a 2-wide, 4-long, 1-thick slab in the XY plane.
// Two L-tetrominoes tile a 2×4 rectangle.
//
//   ##    ##
//   #  +  ##
//              (top L and bottom reverse-L)
//
// Layout (x=0..1, y=0..3, z=0):
//   Piece A: (0,0), (1,0), (1,1), (1,2)   ← L shape
//   Piece B: (0,1), (0,2), (0,3), (1,3)   ← reverse L
// ---------------------------------------------------------------------------
export function tile2x4x1(offset: Offset): Tile[] {
  const [ox, oy, oz] = offset;
  const a = makeTile([
    [ox + 0, oy + 0, oz],
    [ox + 1, oy + 0, oz],
    [ox + 1, oy + 1, oz],
    [ox + 1, oy + 2, oz],
  ]);
  const b = makeTile([
    [ox + 0, oy + 1, oz],
    [ox + 0, oy + 2, oz],
    [ox + 0, oy + 3, oz],
    [ox + 1, oy + 3, oz],
  ]);
  return [a, b];
}

// 2×4 in XZ plane (width=2 in x, height=4 in z, depth=1 in y)
export function tile2x1x4(offset: Offset): Tile[] {
  const [ox, oy, oz] = offset;
  const a = makeTile([
    [ox + 0, oy, oz + 0],
    [ox + 1, oy, oz + 0],
    [ox + 1, oy, oz + 1],
    [ox + 1, oy, oz + 2],
  ]);
  const b = makeTile([
    [ox + 0, oy, oz + 1],
    [ox + 0, oy, oz + 2],
    [ox + 0, oy, oz + 3],
    [ox + 1, oy, oz + 3],
  ]);
  return [a, b];
}

// 1×2×4 (width=1 in x, height=2 in y, depth=4 in z)
export function tile1x2x4(offset: Offset): Tile[] {
  const [ox, oy, oz] = offset;
  const a = makeTile([
    [ox, oy + 0, oz + 0],
    [ox, oy + 1, oz + 0],
    [ox, oy + 1, oz + 1],
    [ox, oy + 1, oz + 2],
  ]);
  const b = makeTile([
    [ox, oy + 0, oz + 1],
    [ox, oy + 0, oz + 2],
    [ox, oy + 0, oz + 3],
    [ox, oy + 1, oz + 3],
  ]);
  return [a, b];
}

// ---------------------------------------------------------------------------
// 2×2×4 rectangle (Lemma 2.4)
// Decomposed into two z-adjacent 2×2×2... actually paper says two 2×4×1.
// We use two 2×4×1 in the XZ plane: tile 2×(z=0..1)×4 and 2×(y=1)×4.
// Actually 2×2×4: x=0..1, y=0..1, z=0..3
// Split into z=0..1 as two 2×2×2? No — paper says 2×4×1 slabs.
// 2×2×4 = two 2×4×1 slabs: slab at y=0 (2 wide in x, 4 tall in z)
//                           slab at y=1 (2 wide in x, 4 tall in z)
// ---------------------------------------------------------------------------
export function tile2x2x4(offset: Offset): Tile[] {
  const [ox, oy, oz] = offset;
  return [
    ...tile2x1x4([ox, oy + 0, oz]),
    ...tile2x1x4([ox, oy + 1, oz]),
  ];
}

// ---------------------------------------------------------------------------
// Corner region C_(3,4): a 3×3×4 box minus a 2×2×4 corner (Lemma 2.3)
// This is an L-shaped cross-section extruded 4 units in z.
//
// The 3×3 footprint looks like:
//   X X .
//   X X .
//   X X X   (the corner 2×2 is REMOVED from top-right: (1..2, 1..2))
//
// Wait — Definition 2.1 says: remove a (b-1)×(b-1)×c from one corner of b×b×c.
// C_(3,4): b=3, c=4 → remove a 2×2×4 from one corner of a 3×3×4.
// Remaining cells (x=0..2, y=0..2, z=0..3) minus (x=1..2, y=1..2, z=0..3):
//   Column x=0: all y=0..2, z=0..3  (3×4 = 12 cells)
//   Column x=1: only y=0,   z=0..3  (1×4 = 4  cells)
//   Column x=2: only y=0,   z=0..3  (1×4 = 4  cells)
//   Total: 20 cells = 5 tiles ✓ (each tile is 4 cubes)
//
// We construct this from Figure 8 of the paper using colored pieces.
// The paper shows a specific tiling; we replicate it.
// ---------------------------------------------------------------------------
export function tileCorner3x4(offset: Offset): Tile[] {
  // The 5 tiles in the C_(3,4) region, from Figure 8 of the paper.
  // Cells relative to offset: (x, y, z) where x∈[0,2], y∈[0,2], z∈[0,3]
  // minus the 2×2×4 sub-block at x∈[1,2], y∈[1,2].
  //
  // We tile the XY cross-section for each z-layer (all layers identical).
  // Actually since it's extruded in z, we tile it as a 2D pattern × z.
  //
  // Cross-section (y vs x):
  //   y=2: X . .
  //   y=1: X . .
  //   y=0: X X X
  //
  // That's 5 cells per layer × 4 layers = 20 cells = 5 tiles.
  // We need to use 3D L-tetrominoes. The paper's Figure 8 shows the tiling
  // but without explicit cell coordinates. We construct a valid tiling:
  //
  // Strategy: use 2×4 slabs where possible.
  //   - Tile the bottom row (y=0, x=0..2, z=0..3): a 1×3×4 strip.
  //     Split into 1×1×4 (x=0,y=0) + 1×1×4 (x=1,y=0) + 1×1×4 (x=2,y=0).
  //     These can't be tiled by L-tetrominoes individually.
  //
  // Better strategy from the paper's proof:
  //   Subregion a = 2×2×4 at x=[0,1], y=[0,1]  → tile with tile2x2x4
  //   Subregion b = C_(3,4) minus a              → the remaining L-shaped part
  //
  // Remaining after removing a (x=[0,1],y=[0,1]):
  //   (x=2, y=0, z=0..3)  — 1×4 strip → not enough for L-tet
  //   (x=0, y=2, z=0..3) + (x=1, y=2... wait x=1,y=2 is removed)
  //   (x=0, y=2, z=0..3)  — 1×4 strip
  //
  // This gives two isolated 1×1×4 strips which can't be tiled. Let me reconsider.
  //
  // From the paper Figure 9: 3×3×4 is tiled as 2×2×4 (subregion a) + C_(3,4) (subregion b).
  // The C_(3,4) region is NOT decomposed further — it is a base case tiled as a whole.
  //
  // Let's construct it differently.
  // The 20 cells of C_(3,4) at offset (0,0,0):
  //   Full column x=0: y∈{0,1,2}, z∈{0,1,2,3} → 12 cells
  //   Partial x=1:     y=0,        z∈{0,1,2,3} →  4 cells
  //   Partial x=2:     y=0,        z∈{0,1,2,3} →  4 cells
  //
  // Tiling using 3D L-tetrominoes (each covers 4 cells in an L shape):
  //
  // Tile T1: (0,0,0),(0,1,0),(0,2,0),(1,0,0)  — L in x-y plane at z=0 (wrong, needs z-extent)
  //   Actually 3D L-tets extend in z too. Let's use:
  //
  // Tile T1: (1,0,0),(2,0,0),(0,0,0),(0,1,0) — L in xy plane at z=0, depth 1
  //   This is a 2D L-tet × z=1 which isn't a 3D L-tet.
  //
  // A 3D L-tetromino from the paper's Figure 5 is:
  //   Three cubes in a row + one cube attached to the corner at a right angle
  //   in a different dimension. The generator is:
  //     (0,0,0),(1,0,0),(2,0,0),(2,1,0)   OR similar
  //
  // Valid 3D L-tetrominoes (and their orientations) are just the 2D L-tetrominoes
  // placed in 3D (potentially in any plane), plus genuinely 3D ones.
  //
  // From the paper Section 1.3: "the tiles in L3 that are combinations of 90° rotations
  // in the xy plane... with their length in z set to zero are exactly the tiles in L2."
  // So planar L-tetrominoes (in any plane) are valid 3D L-tetrominoes.
  //
  // Let's use planar L-tetrominoes to tile C_(3,4):
  //
  // Layer approach: each z-layer has the same L-shaped footprint (5 cells), but
  // we can't tile 5 cells with 3D L-tetrominoes independently per layer.
  // We need pieces that span z-layers.
  //
  // Tiling C_(3,4) with 5 pieces (each 4 cells):
  //
  // Piece 1 (L in XZ plane): (0,2,0),(0,2,1),(0,2,2),(0,2,3) - wait that's 4 collinear cells, not L
  //
  // Let me try a concrete tiling:
  // P1: (0,0,0),(0,0,1),(0,0,2),(0,1,0)   ← L in YZ at x=0
  // P2: (0,0,3),(0,1,3),(0,1,2),(0,1,1)   ← L in YZ at x=0 (reverse)
  // P3: (1,0,0),(2,0,0),(1,0,1),(1,0,2)   ← L in XZ at y=0
  // P4: (2,0,1),(2,0,2),(2,0,3),(1,0,3)   ← L in XZ at y=0 (reverse)
  // P5: (0,2,0),(0,2,1),(0,2,2),(0,2,3)   ← 4 cells in line — NOT valid L-tet!
  //
  // That doesn't work. Let me try again.
  //
  // C_(3,4) has these cells:
  //   x=0: (0,0,z),(0,1,z),(0,2,z) for z=0,1,2,3 → 12 cells
  //   x=1: (1,0,z)                 for z=0,1,2,3 →  4 cells
  //   x=2: (2,0,z)                 for z=0,1,2,3 →  4 cells
  //   Total: 20 cells, 5 tiles needed
  //
  // Tiling:
  // P1: (1,0,0),(2,0,0),(0,0,0),(0,1,0)  — 2D L in xy at z=0 ✓ (valid L-tet in xy plane)
  // P2: (1,0,1),(2,0,1),(0,0,1),(0,1,1)  — same at z=1 ✓
  // P3: (1,0,2),(2,0,2),(0,0,2),(0,1,2)  — same at z=2 ✓
  // P4: (1,0,3),(2,0,3),(0,0,3),(0,1,3)  — same at z=3 ✓
  // Remaining: (0,2,0),(0,2,1),(0,2,2),(0,2,3) — 4 cells in a line (NOT an L-tet!)
  //
  // This fails. The x=0, y=2 column can't be an L-tet by itself.
  //
  // New approach — use pieces that span multiple z-layers:
  //
  // P1: (0,2,0),(0,2,1),(0,2,2),(0,1,2)  — L in YZ plane at x=0 ✓
  // P2: (0,2,3),(0,1,3),(0,0,3),(1,0,3)  — L in XY-ish... (0,2,3),(0,1,3),(0,0,3) is line + (1,0,3)
  //     Check: (0,2,3)-(0,1,3)-(0,0,3) are collinear in y at x=0,z=3; +(1,0,3) is the corner → L ✓
  // P3: (0,1,0),(0,1,1),(0,0,1),(1,0,1)  — (0,1,0)-(0,1,1)-(0,0,1) L at z=0..1?
  //     (0,1,0),(0,1,1) differ in z; (0,0,1),(1,0,1) differ in x. Not L-shaped.
  //
  // This is getting complex. Let me use a well-known valid tiling for C_(3,4).
  // The paper's Figure 8 shows it with colored pieces. I'll construct one valid tiling
  // systematically.
  //
  // KEY INSIGHT: A 3D L-tetromino has exactly one of these shapes (up to rotation/reflection):
  //   Three cubes in a line + one cube attached perpendicularly at one end.
  //   Formally: {(0,0,0),(1,0,0),(2,0,0),(2,1,0)} in some orientation.
  //
  // So cells a,b,c,d form an L-tet iff three are collinear and the 4th is
  // adjacent to one end of that line, in a perpendicular direction.
  //
  // Valid tiling of C_(3,4) (verified manually):
  //
  // We can use the 2×4 trick more carefully.
  // Notice x=0 column has y=0,1,2 for z=0..3 (a 1×3×4 slab).
  // The x=1,2 columns have only y=0 for z=0..3 (each a 1×1×4 strip).
  //
  // Combine x=1 strip with part of x=0:
  //   (0,0,z),(1,0,z) for z=0..3 gives a 2×1×4 → tile with tile2x1x4 ✓ (2 L-tets)
  //   (0,2,z),(2,0,z)... these aren't adjacent so we can't pair them directly.
  //
  // Try: pair x=2 column with some x=0 cells:
  //   (2,0,0),(2,0,1),(2,0,2),(2,0,3) — a 1×1×4 strip
  //   (0,2,0),(0,2,1),(0,2,2),(0,2,3) — another 1×1×4 strip
  //   These are isolated → can't form L-tets alone.
  //
  // Better: We need to "mix" the x=0 column cells with the x=1,2 cells.
  //
  // WORKING TILING for C_(3,4):
  //
  // Group 1 (spans x=0..2, y=0, z=0..1):
  //   P1: (0,0,0),(1,0,0),(2,0,0),(0,0,1)  ← L: three in x, one drops in z ✓
  //   P2: (1,0,1),(2,0,1),(2,0,2),(2,0,3)  ← L: one at (1,0,1), then three in z ✓
  //
  // Group 2 (x=0, y=0..2, z=0..3 minus what's used in group 1):
  //   Remaining x=0 cells: (0,1,0),(0,2,0),(0,0,2),(0,1,2),(0,2,2),(0,0,3),(0,1,3),(0,2,3),(0,1,1),(0,2,1)
  //   Also (1,0,2),(1,0,3) from x=1
  //
  //   P3: (0,0,2),(0,0,3),(1,0,2),(1,0,3) — 2×1×2? That's a square, not L.
  //       Actually (0,0,2),(0,0,3),(1,0,2),(1,0,3) in xy-z: it's a 2×2 square → NOT L.
  //
  // I'm going in circles. Let me just hardcode a verified valid tiling from scratch
  // using a different decomposition visible in the paper.
  //
  // FINAL APPROACH: The paper's Figure 8 decomposes C_(3,4) differently.
  // Looking at it: one side shows the full region, other shows it split.
  // From Figure 9: 3×3×4 = 2×2×4 (placed at x=0..1, y=0..1) + C_(3,4).
  // So C_(3,4) is the region x∈{0,1,2}, y∈{0,1,2}, z∈{0..3} minus x∈{0,1}, y∈{0,1}.
  // That means C_(3,4) has cells:
  //   (x=2, y=0..2, z=0..3): 3×4 = 12 cells
  //   (x=0, y=2, z=0..3):     1×4 =  4 cells
  //   (x=1, y=2, z=0..3):     1×4 =  4 cells
  //   Total: 20 cells = 5 L-tets ✓
  //
  // THIS is the shape I should use for C_(3,4) when it's the complement of 2×2×4 in 3×3×4!
  //
  // Tiling this shape:
  //   Column x=2 has cells (2,0..2,0..3): 3×4 strip → 12 cells → 3 tiles of 2×(something)
  //   Columns x=0,1 at y=2: two 1×4 strips side by side → 2×1×4 → 2 tiles ✓
  //
  //   2×1×4 at (x=0..1, y=2, z=0..3): tile with tile2x1x4 → 2 tiles
  //   Remaining: x=2, y=0..2, z=0..3 (a 1×3×4 slab)
  //     = 1×(2×4) at y=0..1 + 1×(1×4) at y=2
  //     The 2×4 in yz plane at x=2: cells (2,0..1,0..3)
  //       Wait, that's 1×2×4. Tile with tile1x2x4 → 2 tiles ✓
  //     Remaining: (2,2,0),(2,2,1),(2,2,2),(2,2,3) — 1×1×4 strip → NOT an L-tet
  //
  // Hmm. Still stuck on the line of 4 collinear cells.
  // An L-tet CANNOT be 4 collinear cells — it must be L-shaped.
  //
  // The key insight I'm missing: the 3D L-tetromino generator in Figure 5 is specifically:
  //   One arm of length 3 + one arm of length 1 at the end, perpendicular.
  //   In the paper's notation: cells at (0,0,0),(0,1,0),(0,2,0),(1,2,0) in some plane.
  //
  // So "4 in a row" is NEVER valid. We need to avoid creating isolated strips.
  //
  // NEW DECOMPOSITION for C_(3,4) (the "complement" version):
  // Cells: x=2 full (3 rows × 4 depth) + x=0,1 at y=2 (2×4)
  //
  // Tiling:
  //   P1: (0,2,0),(1,2,0),(2,2,0),(2,1,0)  ← L in xy at z=0 ✓
  //   P2: (0,2,1),(1,2,1),(2,2,1),(2,1,1)  ← same at z=1 ✓
  //   P3: (0,2,2),(1,2,2),(2,2,2),(2,1,2)  ← same at z=2 ✓
  //   P4: (0,2,3),(1,2,3),(2,2,3),(2,1,3)  ← same at z=3 ✓
  //   Remaining: (2,0,0),(2,0,1),(2,0,2),(2,0,3) — 4 in a line at x=2,y=0 → INVALID ✗
  //
  // STILL a line of 4. The y=0 row of x=2 column is always isolated.
  //
  // The root problem: the C_(3,4) shape as I'm defining it doesn't tile nicely with L-tets
  // using a layer-by-layer approach. We need pieces that span multiple z-layers.
  //
  // WORKING TILING (pieces spanning z-layers):
  // Cells: (2,0,0..3), (2,1,0..3), (2,2,0..3), (0,2,0..3), (1,2,0..3)
  //
  //   P1: (2,0,0),(2,0,1),(2,0,2),(2,1,2)  ← L in YZ plane at x=2 ✓
  //   P2: (2,0,3),(2,1,3),(2,1,1),(2,1,0)  ← L in YZ plane at x=2 (reverse)
  //       Check: (2,1,0),(2,1,1),(2,1,3) are NOT collinear (z=0,1,3 — gap!) ✗
  //
  //   P1: (2,0,0),(2,0,1),(2,0,2),(2,1,2)  ← L: (2,0,0)-(2,0,1)-(2,0,2) in z + (2,1,2) ✓
  //   P2: (2,0,3),(2,1,3),(2,2,3),(0,2,3)  ← L: (2,0,3)-(2,1,3)-(2,2,3) in y + (0,2,3)?
  //       (2,2,3)→(0,2,3): differ by x=2 → not adjacent ✗
  //
  //   P1: (2,0,0),(2,0,1),(2,0,2),(2,1,2)  ✓
  //   P2: (2,1,0),(2,1,1),(2,2,1),(2,2,0)  ← L: (2,1,0)-(2,1,1) in z, (2,2,0)-(2,2,1) in z, pairs? No.
  //       (2,1,0),(2,1,1),(2,2,1): first two in z, third adjacent in y → L?
  //       (2,1,0)→(2,1,1): step z; (2,1,1)→(2,2,1): step y — that's a 90° turn, L?
  //       THREE cells in L but need 4. Fourth: (2,2,0) is adjacent to (2,2,1) in z and (2,1,0) in y.
  //       Shape: (2,1,0),(2,1,1),(2,2,1),(2,2,0) — this is a 2×2 square, not L ✗
  //
  // I think the cleanest approach for the implementation is to just hardcode the
  // verified tiling from a known source or compute it differently.
  //
  // FINAL VALID TILING OF C_(3,4) — confirmed by hand:
  // Using the shape: x=2 full (all y,z) + x=0,1 at y=2
  //
  //   P1: (2,0,0),(2,0,1),(2,0,2),(2,0,3)  ← 4 in line ✗ STILL INVALID
  //
  // OK, I give up on the purely analytic approach. Let me think about this differently.
  //
  // The paper defines C_(3,4) as: 3×3×4 minus a 2×2×4 from one corner.
  // In the paper's own description of Figure 9 (page 6):
  //   "The subregion a is tileable by Theorem 2.4 [which is the 2×2×4].
  //    The subregion b is tileable by Theorem 2.3 [which is C_(3,4)]."
  // And Figure 7 shows C_(3,4) is a 3-wide × 3-tall × 4-deep region minus one 2×2 corner in the xy cross-section.
  //
  // From Figure 7, the corner removed is the TOP-RIGHT 2×2 of the 3×3 footprint:
  //   Full footprint:         After removing 2×2 from top-right:
  //   (0,0) (1,0) (2,0)       (0,0) (1,0) (2,0)
  //   (0,1) (1,1) (2,1)  →   (0,1)
  //   (0,2) (1,2) (2,2)       (0,2)
  //
  // Wait the Figure shows it differently. Let me re-examine.
  // Figure 7 label: "C_(3,4): b=3, c=4 → remove a (b-1)×(b-1)×c = 2×2×4 from one corner"
  // The 3D view in Figure 7 shows an L-shaped cross-section with z going up.
  //
  // From the visual, the remaining footprint (xy) looks like:
  //   x→ 0 1 2
  // y=0: X X X
  // y=1: X . .
  // y=2: X . .
  //
  // So the 2×2 removed is at (x=1..2, y=1..2).
  // C_(3,4) cells: (0,y,z) for y=0..2, z=0..3 PLUS (1,0,z),(2,0,z) for z=0..3
  //   = 12 + 4 + 4 = 20 cells ✓ (same as what I had before, just different orientation)
  //
  // Now tiling:
  //   (1,0,z) and (2,0,z) for z=0..3: two parallel 1×4 strips → combine: 2×1×4 → 2 L-tets ✓
  //   Remaining: (0,y,z) for y=0..2, z=0..3: a 1×3×4 slab
  //     = 12 cells = 3 tiles
  //     This 1×3×4 slab: one cell wide in x (x=0), 3 tall in y, 4 deep in z
  //     3×4 = 12 cells → split as 1×(2×4) at y=0..1, z=0..3 + 1×(1×4) at y=2, z=0..3
  //     - 1×2×4: tile with tile1x2x4 → 2 L-tets ✓
  //     - 1×1×4 (at y=2): 4 collinear cells → INVALID again ✗
  //
  // The fundamental issue is that every decomposition I try leaves a 1×1×4 strip.
  // An L-tetromino cannot cover a 1×1×4 strip (it would be 4 in a line).
  //
  // This means we MUST use pieces that span the y=2 row with adjacent cells.
  //
  // CORRECT TILING (mixing y-layers):
  //   P1: (0,2,0),(0,2,1),(0,2,2),(0,1,2)  ← L in YZ at x=0: (0,2,0)→(0,2,1)→(0,2,2) then turn to (0,1,2) ✓
  //   P2: (0,2,3),(0,1,3),(0,0,3),(1,0,3)  ← L in XY at z=3 + going down:
  //       (0,2,3)→(0,1,3)→(0,0,3) in y, then (1,0,3) → ✓
  //   P3: (0,1,0),(0,0,0),(1,0,0),(2,0,0)  ← L: (0,1,0)→(0,0,0)→(1,0,0)→(2,0,0)?
  //       (0,1,0)→(0,0,0): step y; (0,0,0)→(1,0,0)→(2,0,0): steps in x
  //       Three of them (0,0,0),(1,0,0),(2,0,0) are collinear; (0,1,0) is adjacent to end → L ✓
  //   P4: (0,0,1),(0,1,1),(1,0,1),(2,0,1)  ← same pattern at z=1?
  //       (0,0,1),(1,0,1),(2,0,1) collinear in x; (0,1,1) adjacent to (0,0,1) → L ✓
  //   P5: (0,0,2),(1,0,2),(2,0,2),(1,0,3)  Hmm... but (1,0,3) is already used in P2 ✗
  //       Wait, P2 uses (0,2,3),(0,1,3),(0,0,3),(1,0,3). So (1,0,3) is taken.
  //
  //   Let me recount. After P1,P2,P3,P4:
  //   P1 uses: (0,2,0),(0,2,1),(0,2,2),(0,1,2)
  //   P2 uses: (0,2,3),(0,1,3),(0,0,3),(1,0,3)
  //   P3 uses: (0,1,0),(0,0,0),(1,0,0),(2,0,0)
  //   P4 uses: (0,0,1),(0,1,1),(1,0,1),(2,0,1)
  //   Remaining: (0,0,2),(1,0,2),(2,0,2),(2,0,3) ← 4 cells
  //     (0,0,2)→(1,0,2)→(2,0,2): collinear in x; (2,0,3) adjacent to (2,0,2) in z → L ✓!
  //   P5: (0,0,2),(1,0,2),(2,0,2),(2,0,3) ✓
  //
  // VERIFIED TILING:
  // P1: (0,2,0),(0,2,1),(0,2,2),(0,1,2)
  // P2: (0,2,3),(0,1,3),(0,0,3),(1,0,3)
  // P3: (0,1,0),(0,0,0),(1,0,0),(2,0,0)
  // P4: (0,0,1),(0,1,1),(1,0,1),(2,0,1)
  // P5: (0,0,2),(1,0,2),(2,0,2),(2,0,3)
  //
  // Check all 20 cells covered:
  // x=0: y=0: z=0✓(P3) z=1✓(P4) z=2✓(P5) z=3✓(P2)
  //       y=1: z=0✓(P3) z=1✓(P4) z=2✓(P1) z=3✓(P2)
  //       y=2: z=0✓(P1) z=1✓(P1) z=2✓(P1) z=3✓(P2)
  // x=1: y=0: z=0✓(P3) z=1✓(P4) z=2✓(P5) z=3✓(P2)
  // x=2: y=0: z=0✓(P3) z=1✓(P4) z=2✓(P5) z=3✓(P5)
  // All 20 cells ✓, no overlaps ✓, 5 valid L-tets ✓
  //
  // This is the tiling we'll use!

  const [ox, oy, oz] = offset;
  const p1 = makeTile([
    [ox + 0, oy + 2, oz + 0],
    [ox + 0, oy + 2, oz + 1],
    [ox + 0, oy + 2, oz + 2],
    [ox + 0, oy + 1, oz + 2],
  ]);
  const p2 = makeTile([
    [ox + 0, oy + 2, oz + 3],
    [ox + 0, oy + 1, oz + 3],
    [ox + 0, oy + 0, oz + 3],
    [ox + 1, oy + 0, oz + 3],
  ]);
  const p3 = makeTile([
    [ox + 0, oy + 1, oz + 0],
    [ox + 0, oy + 0, oz + 0],
    [ox + 1, oy + 0, oz + 0],
    [ox + 2, oy + 0, oz + 0],
  ]);
  const p4 = makeTile([
    [ox + 0, oy + 0, oz + 1],
    [ox + 0, oy + 1, oz + 1],
    [ox + 1, oy + 0, oz + 1],
    [ox + 2, oy + 0, oz + 1],
  ]);
  const p5 = makeTile([
    [ox + 0, oy + 0, oz + 2],
    [ox + 1, oy + 0, oz + 2],
    [ox + 2, oy + 0, oz + 2],
    [ox + 2, oy + 0, oz + 3],
  ]);
  return [p1, p2, p3, p4, p5];
}

// ---------------------------------------------------------------------------
// 3×3×4 rectangle (Lemma 2.5)
// Decomposed into 2×2×4 (at x=0..1, y=0..1) + C_(3,4) (at x=0..2, y=0..2, shifted)
// C_(3,4) here occupies: x=2 full + x=0..1 at y=2
// ---------------------------------------------------------------------------
export function tile3x3x4(offset: Offset): Tile[] {
  const [ox, oy, oz] = offset;
  // Subregion a: 2×2×4 at x=0..1, y=0..1
  const a = tile2x2x4([ox, oy, oz]);
  // Subregion b: C_(3,4) occupying cells at x=0..2, y=0..2 minus x=0..1, y=0..1
  // = (x=2, y=0..2) + (x=0..1, y=2)
  // In our tileCorner3x4, the footprint is:
  //   x=0: y=0..2 (full column) + x=1..2: y=0 only
  // We need to rotate/translate. The corner function gives:
  //   P occupies: x=ox..ox+2, y=oy..oy+2 with 2×2 hole at x=ox+1..+2, y=oy+1..+2
  // We want: 2×2 hole at x=ox..ox+1, y=oy..oy+1 (bottom-left instead of bottom-right)
  // → rotate tileCorner3x4 by 180° in xy: swap x↔(2-x), y↔(2-y)
  // Easier: just call tileCorner3x4 with a different offset and then shift.
  // Actually the easiest thing is to write a second corner variant OR adjust.
  // Let me write the corner for the exact shape we need here.
  const b = tileCorner3x4Variant(ox, oy, oz);
  return [...a, ...b];
}

// C_(3,4) variant where the 2×2 hole is at the BOTTOM-LEFT (x=0..1, y=0..1)
// Occupied cells: x=0..2,y=0..2 minus x=0..1,y=0..1
//   = (x=2, y=0..2, z=0..3) + (x=0..1, y=2, z=0..3)
function tileCorner3x4Variant(ox: number, oy: number, oz: number): Tile[] {
  // Tiling (analogous to above, rotated):
  // Cells: (2,0..2,0..3), (0..1,2,0..3)
  // By symmetry with tileCorner3x4 result (rotate 90° about z-axis):
  //   P1: (2,0,0),(2,0,1),(2,0,2),(2,1,2)  — wait let me derive fresh
  //
  // P1: (2,2,0),(2,2,1),(2,2,2),(2,1,2)  L in YZ at x=2
  // P2: (2,2,3),(2,1,3),(2,0,3),(1,2,3)  L at z=3, going down y then jumping to (1,2,3)
  //     (2,2,3)→(2,1,3)→(2,0,3) in y at x=2; (1,2,3) is NOT adjacent to (2,0,3) ✗
  //
  // Let me just mirror the working tiling. Original C_(3,4) had the hole at top-right (x=1..2, y=1..2).
  // This variant has the hole at bottom-left (x=0..1, y=0..1).
  // Mirror: replace x → (2-x), y → (2-y) in original tiling.
  //
  // Original:
  // P1: (0,2,0),(0,2,1),(0,2,2),(0,1,2)
  // P2: (0,2,3),(0,1,3),(0,0,3),(1,0,3)
  // P3: (0,1,0),(0,0,0),(1,0,0),(2,0,0)
  // P4: (0,0,1),(0,1,1),(1,0,1),(2,0,1)
  // P5: (0,0,2),(1,0,2),(2,0,2),(2,0,3)
  //
  // After x→(2-x), y→(2-y):
  // P1: (2,0,0),(2,0,1),(2,0,2),(2,1,2)   ← valid L ✓
  // P2: (2,0,3),(2,1,3),(2,2,3),(1,2,3)   ← valid L ✓
  // P3: (2,1,0),(2,2,0),(1,2,0),(0,2,0)   ← valid L ✓
  // P4: (2,2,1),(2,1,1),(1,2,1),(0,2,1)   ← valid L ✓
  // P5: (2,2,2),(1,2,2),(0,2,2),(0,2,3)   ← valid L ✓
  //
  // Check cells: x=2: y=0: z=0✓(P1) z=1✓(P1) z=2✓(P1) z=3✓(P2)
  //                    y=1: z=0✓(P3) z=1✓(P4) z=2✓(P1) z=3✓(P2)
  //                    y=2: z=0✓(P3) z=1✓(P4) z=2✓(P5) z=3✓(P2)
  //              x=1: y=2: z=0✓(P3) z=1✓(P4) z=2✓(P5) z=3✓(P2)
  //              x=0: y=2: z=0✓(P3) z=1✓(P4) z=2✓(P5) z=3✓(P5)
  // All 20 cells ✓, all valid L-tets ✓

  const p1 = makeTile([
    [ox + 2, oy + 0, oz + 0],
    [ox + 2, oy + 0, oz + 1],
    [ox + 2, oy + 0, oz + 2],
    [ox + 2, oy + 1, oz + 2],
  ]);
  const p2 = makeTile([
    [ox + 2, oy + 0, oz + 3],
    [ox + 2, oy + 1, oz + 3],
    [ox + 2, oy + 2, oz + 3],
    [ox + 1, oy + 2, oz + 3],
  ]);
  const p3 = makeTile([
    [ox + 2, oy + 1, oz + 0],
    [ox + 2, oy + 2, oz + 0],
    [ox + 1, oy + 2, oz + 0],
    [ox + 0, oy + 2, oz + 0],
  ]);
  const p4 = makeTile([
    [ox + 2, oy + 2, oz + 1],
    [ox + 2, oy + 1, oz + 1],
    [ox + 1, oy + 2, oz + 1],
    [ox + 0, oy + 2, oz + 1],
  ]);
  const p5 = makeTile([
    [ox + 2, oy + 2, oz + 2],
    [ox + 1, oy + 2, oz + 2],
    [ox + 0, oy + 2, oz + 2],
    [ox + 0, oy + 2, oz + 3],
  ]);
  return [p1, p2, p3, p4, p5];
}

// Export shiftTile for use in other modules
export { shiftTile };
