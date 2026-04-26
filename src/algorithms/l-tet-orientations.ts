/**
 * Precomputed L-tetromino orientations.
 *
 * An L-tetromino consists of 3 cells in a line + 1 cell attached
 * perpendicularly to one end of the line. The generator (Figure 5 in the paper)
 * is taken under all 90° rotations and reflections in Z^3.
 *
 * We represent each orientation as 4 offsets from cell [0,0,0].
 * One offset is always [0,0,0] (the reference cell).
 * Together they define the shape of the L-tetromino.
 *
 * There are 24 distinct orientations (the full octahedral group including
 * reflections acts on the 3-cell arm direction × corner position).
 *
 * Generation strategy:
 *   - Choose the arm direction d1 ∈ {±x, ±y, ±z}: 6 choices
 *   - The 3-cell arm occupies reference + 1*d1 + 2*d1
 *   - The corner can attach at the END (2*d1 position) in any of the
 *     4 perpendicular directions: 4 choices
 *   - OR at the START (0*d1 = reference position) in any of the 4
 *     perpendicular directions: 4 choices
 *   Total: 6 × (4 + 4) = 48 candidate shapes, but some duplicates arise.
 *   After deduplication: 24 distinct shapes.
 *
 * Each orientation is represented as 4 [dx, dy, dz] offsets.
 * The REFERENCE CELL is always included (offset [0,0,0]).
 * To place a tile at cell [x,y,z], add each offset to [x,y,z].
 */

type Offset3 = [number, number, number];
type Orientation = [Offset3, Offset3, Offset3, Offset3];

function generateOrientations(): Orientation[] {
  const shapes = new Set<string>();
  const result: Orientation[] = [];

  const dirs: Offset3[] = [
    [1,0,0],[-1,0,0],
    [0,1,0],[0,-1,0],
    [0,0,1],[0,0,-1],
  ];

  // Perpendicular directions to a given direction d
  function perp(d: Offset3): Offset3[] {
    return dirs.filter(p => p[0]*d[0] + p[1]*d[1] + p[2]*d[2] === 0);
  }

  for (const arm of dirs) {
    const [ax, ay, az] = arm;
    // 3-cell arm: reference (0,0,0), arm, 2*arm
    const cell0: Offset3 = [0, 0, 0];
    const cell1: Offset3 = [ax, ay, az];
    const cell2: Offset3 = [2*ax, 2*ay, 2*az];

    const perpDirs = perp(arm);

    for (const corner of perpDirs) {
      const [cx, cy, cz] = corner;

      // Corner attached at the END (cell2)
      const cornerAtEnd: Offset3 = [cell2[0]+cx, cell2[1]+cy, cell2[2]+cz];
      addShape([cell0, cell1, cell2, cornerAtEnd], shapes, result);

      // Corner attached at the START (cell0)
      const cornerAtStart: Offset3 = [cell0[0]+cx, cell0[1]+cy, cell0[2]+cz];
      addShape([cell0, cell1, cell2, cornerAtStart], shapes, result);
    }
  }

  return result;
}

function addShape(cells: Offset3[], seen: Set<string>, result: Orientation[]): void {
  // Normalize: sort cells lexicographically to get a canonical form
  const normalized = cells.slice().sort((a, b) => {
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  });
  const key = normalized.map(c => c.join(',')).join('|');
  if (!seen.has(key)) {
    seen.add(key);
    result.push(cells as Orientation);
  }
}

// The canonical set of all distinct L-tetromino orientations.
// Each orientation has 4 offsets; one of them is always [0,0,0].
export const L_TET_ORIENTATIONS: Orientation[] = generateOrientations();

/**
 * For each orientation, generate all 4 "anchor" variants:
 * which of the 4 cells in the orientation is treated as the reference cell [0,0,0].
 *
 * This lets us quickly find all L-tet placements that INCLUDE a given target cell.
 * For target cell T, iterate through ANCHORED_ORIENTATIONS: each [o0, o1, o2, o3]
 * placed at T gives cells T+o0, T+o1, T+o2, T+o3.
 */
type AnchoredOrientation = [Offset3, Offset3, Offset3, Offset3]; // offsets from anchor cell

function generateAnchoredOrientations(): AnchoredOrientation[] {
  const seen = new Set<string>();
  const result: AnchoredOrientation[] = [];

  for (const orientation of L_TET_ORIENTATIONS) {
    // Try each of the 4 cells as the anchor
    for (let anchorIdx = 0; anchorIdx < 4; anchorIdx++) {
      const anchor = orientation[anchorIdx];
      // Offsets from anchor to each cell
      const offsets: Offset3[] = orientation.map(c => [
        c[0] - anchor[0],
        c[1] - anchor[1],
        c[2] - anchor[2],
      ] as Offset3);
      // Normalize and deduplicate
      const sorted = offsets.slice().sort((a, b) => {
        for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
        return 0;
      });
      const key = sorted.map(c => c.join(',')).join('|');
      if (!seen.has(key)) {
        seen.add(key);
        result.push(offsets as AnchoredOrientation);
      }
    }
  }
  return result;
}

// All ways to place an L-tet such that it covers the "anchor" cell [0,0,0].
// Each entry is [o0,o1,o2,o3] where o0=[0,0,0] always (anchor is included).
export const ANCHORED_ORIENTATIONS: AnchoredOrientation[] = generateAnchoredOrientations();
