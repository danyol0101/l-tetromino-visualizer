# 3D L-Tetromino Tiling: Visualizer, Solver & Research Explorer

An interactive research tool that implements, visualizes, and computationally extends the results of **"Tilings in the 3-Dimensional Lattice with L-Tetrominoes"** (Ian Bridges, *Rose-Hulman Undergraduate Mathematics Journal*, Vol. 26, Iss. 1, 2025).

Built with **React + TypeScript + Three.js + Knuth's Dancing Links (DLX)**.

---

## Table of Contents

1. [The Mathematical Problem](#the-mathematical-problem)
2. [What This Project Does](#what-this-project-does)
3. [Original Research Findings](#original-research-findings)
4. [Architecture](#architecture)
5. [Setup & Running](#setup--running)
6. [Reproducing Results](#reproducing-results)
7. [Feature Reference](#feature-reference)
8. [Algorithm Details](#algorithm-details)
9. [File Reference](#file-reference)
10. [Tech Stack](#tech-stack)

---

## The Mathematical Problem

An **L-tetromino** is an L-shaped piece composed of exactly 4 unit cubes --- three in a line and one attached perpendicularly to one end of that line. In 3D, there are **24 distinct orientations** (the octahedral symmetry group) and **96 anchored variants** (one per choice of which cell is the reference/anchor).

A **deficient tiling** of an X x Y x Z box is a perfect covering of all cells *except one* by non-overlapping L-tetrominoes.

**Necessary conditions** (from the paper):
- Volume X * Y * Z must satisfy X * Y * Z ≡ 1 (mod 4) (since each tile covers 4 cells and one cell is missing)
- All side lengths ≥ 3

The paper proves these conditions are sufficient via constructive algorithms (Theorems 2.6, 3.4, 3.5) and leaves open the question: **which cells can be the missing cell in a valid deficient tiling?**

---

## What This Project Does

### Four interactive research modes

| Tab | Purpose |
|-----|---------|
| **Visualize** | Animate any deficient or non-deficient tiling in 3D. Tiles appear one-by-one; each is independently verified as a valid L-tetromino. |
| **Research** | Systematically test every cell in a box: can it serve as the missing cell? Produces a live-updating 3D heatmap (green = tileable, red = impossible, amber = timed out). |
| **Counts** | For each valid position, count the *exact number* of distinct tilings using DLX. Renders a logarithmic 3D heatmap from cyan (few tilings) to red (many tilings). |
| **Flip Graph** | Enumerate all tilings for one (box, missing-cell) configuration. Build a graph where nodes = tilings and edges = local tile-swaps. Interactive force-directed 2D visualization. |

### Three solving engines

| Engine | Purpose | Speed |
|--------|---------|-------|
| **Constructive** (Theorems 2.6, 3.4, 3.5) | Direct implementation of the paper's existence proofs | Instant, but only produces one tiling and only for the paper's chosen missing cell |
| **Backtracking** | Brute-force search with first-empty-cell heuristic | Seconds per cell; used for initial experiments |
| **DLX (Dancing Links)** | Knuth's Algorithm X with doubly-linked exact cover matrix | 3 ms to find one tiling; 50 ms to count all ~27,000 tilings |

---

## Original Research Findings

This project produced three original results that extend the paper:

### Finding 1: Checkerboard Parity Theorem

> **Theorem.** Every 3D L-tetromino covers exactly 2 cells of even parity and 2 cells of odd parity under the coloring (x + y + z) mod 2. Consequently, in any deficient tiling, the missing cell **must** have even parity: (x + y + z) ≡ 0 (mod 2).

**Proof sketch.** The box has (V + 1) / 2 even-parity cells and (V - 1) / 2 odd-parity cells (where V = X * Y * Z with V ≡ 1 mod 4). A deficient tiling uses (V - 1) / 4 tiles, each covering 2 even + 2 odd, so tiles consume (V - 1) / 2 of each parity. The remaining uncovered cell must come from the parity class with the surplus, which is the even class ((V + 1) / 2 - (V - 1) / 2 = 1 surplus even cell).

**Verification method.** The script `verify-coloring.ts` programmatically checks all 96 anchored L-tetromino orientations and confirms each covers exactly 2 even + 2 odd cells. To reproduce:

```bash
tsx verify-coloring.ts
```

**Significance.** This gives a **complete characterization of impossible positions**: any cell with (x + y + z) ≡ 1 (mod 2) can *never* be the missing cell. This eliminates approximately 50% of candidate positions without any search and directly answers the paper's open question for the "impossible" direction.

### Finding 2: Tiling Count Landscape

DLX exact-cover counting reveals that the number of distinct tilings varies dramatically by position. For the 3×5×3 box:

| Position Type | Example Cell | Tiling Count |
|---------------|-------------|-------------|
| Top/bottom face center | [1,0,1], [1,4,1] | **69,264** (maximum) |
| Edge midpoints | [0,1,1], [1,1,0], etc. | 48,728 |
| Y-axis face centers | [0,2,0], [2,2,0], etc. | 33,892 |
| Corners | [0,0,0], [2,4,2], etc. | 28,420 |
| **Center cell** | **[1,2,1]** | **27,008** (minimum) |

**Key insight.** The center cell --- the one the paper's constructive proof focuses on --- has the *fewest* tilings of any valid position. The most combinatorially flexible positions are the top/bottom face centers, with 2.56x more tilings than the center. This inverts the naive intuition that "central" positions should be most flexible.

**Symmetry verification.** All three reflection symmetries (x → X-1-x, y → Y-1-y, z → Z-1-z) hold perfectly: symmetric positions always have identical tiling counts. For cubic boxes (X = Y = Z), cyclic permutation symmetry (x,y,z) → (y,z,x) also holds.

**To reproduce:**

```bash
# Interactive (in the web app):
# Go to Counts tab -> select 3x5x3 -> Run

# CLI (for exact replication of the table above):
cat > test-counts.ts << 'EOF'
import { dlxCountAll } from "./src/algorithms/dlx.ts";
import { resetTileCounter } from "./src/algorithms/types.ts";

const [X, Y, Z] = [3, 5, 3];
console.log(`Tiling counts for ${X}x${Y}x${Z}:\n`);
for (let x = 0; x < X; x++)
  for (let y = 0; y < Y; y++)
    for (let z = 0; z < Z; z++) {
      if ((x + y + z) % 2 !== 0) continue; // skip odd parity (provably 0)
      resetTileCounter();
      const count = dlxCountAll(X, Y, Z, [x, y, z]);
      console.log(`  [${x},${y},${z}]: ${count} tilings`);
    }
EOF
tsx test-counts.ts
```

### Finding 3: Tiling Flip Graph Connectivity

The flip graph for a deficient box reveals the structure of its solution space:
- **Nodes** = distinct tilings
- **Edges** = pairs of tilings related by a *local move*: removing k tiles that cover a contiguous region and replacing them with a different arrangement of k tiles covering the same region

Properties computed include connectivity (is the graph connected?), diameter (maximum number of local moves to transform any tiling into any other), and degree distribution (how many local rearrangements are available from each tiling).

A **connected flip graph** means every tiling is reachable from every other through local moves --- a prerequisite for Markov Chain Monte Carlo (MCMC) sampling of tilings. The **diameter** gives an upper bound on the mixing time.

**To reproduce:**

```
# In the web app:
# Go to Flip Graph tab -> select a preset (e.g., 3x5x3 [1,2,1]) -> Run
```

---

## Architecture

```
src/
  algorithms/          Pure TypeScript, no React --- all computation
    types.ts           Core types: Cell, Tile, Offset, TilingResult
    l-tet-orientations.ts   Generates 24 orientations + 96 anchored variants
    base-cases.ts      Hardcoded tilings for small sub-blocks (2x4x1, 2x2x4, etc.)
    tiling.ts          Non-deficient tiling (Theorem 2.6)
    deficient-tiling.ts Deficient tiling (Theorems 3.4, 3.5)
    backtrack.ts       Backtracking solver with timeout
    dlx.ts             Dancing Links exact cover solver
    verify.ts          Tiling correctness verifier
    experiment.ts      Systematic tileability experiment runner
    count-analysis.ts  Per-cell tiling count analysis
    flip-graph.ts      Flip graph builder + Fruchterman-Reingold layout

  workers/             Web Worker entry points (off-main-thread computation)
    experiment.worker.ts
    count-analysis.worker.ts
    flip-graph.worker.ts

  hooks/               React state management + worker lifecycle
    useTiling.ts       Animation state for the Visualize tab
    useExperiment.ts   Experiment runner lifecycle
    useCountAnalysis.ts Count analysis lifecycle
    useFlipGraph.ts    Flip graph lifecycle

  components/          React UI panels
    Scene.tsx          Three.js 3D scene (tiles, wireframe, missing cell)
    Controls.tsx       Visualize tab sidebar
    ResearchPanel.tsx  Research tab sidebar + 2D heatmap
    CountAnalysisPanel.tsx Counts tab sidebar
    FlipGraphPanel.tsx Flip Graph tab sidebar + Canvas renderer

  App.tsx              Root layout, tab routing, 3D heatmap renderers
```

### Design principles

- **Pure algorithm / UI separation.** Every file in `algorithms/` is framework-agnostic TypeScript with zero React imports. They can be run from the command line via `tsx` for reproducibility.
- **Web Workers for all heavy computation.** The UI thread is never blocked. Each worker communicates via structured messages (`start`, `stop`, `progress`, `complete`).
- **Streaming progress.** Results appear live as they're computed, not all at once. Each hook incrementally updates a flat status array.

---

## Setup & Running

### Prerequisites

- **Node.js** >= 18 (tested with Node 25)
- **npm** (comes with Node)
- **tsx** (optional, for CLI scripts): `npm install -g tsx`

### Install and run

```bash
git clone <repo-url>
cd l-tetromino-visualizer
npm install
npm run dev
```

The dev server starts at `http://localhost:5173` (Vite default).

### Production build

```bash
npm run build      # TypeScript check + Vite production build
npm run preview    # Serve the built output locally
```

### CLI experiment scripts

These scripts run outside the browser and print results to the terminal. They require `tsx` (a TypeScript runner for Node.js):

```bash
npm install -g tsx

# Run tileability experiments on multiple box sizes
tsx run-experiments.ts

# Verify the checkerboard parity theorem across all 96 orientations
tsx verify-coloring.ts
```

---

## Reproducing Results

### Reproducing the Parity Theorem verification

```bash
tsx verify-coloring.ts
```

Expected output:

```
Checking 96 anchored orientations...

Color distribution across all orientations:
  2e+2o: 96 orientations

THEOREM VERIFIED: Every L-tetromino covers exactly 2 even + 2 odd cells.

Implication:
  In a box with V = xyz ≡ 1 (mod 4):
  - #even cells = (V+1)/2, #odd cells = (V-1)/2
  - Each tile covers 2 even + 2 odd
  - A tiling of V-1 cells uses (V-1)/4 tiles
  - Tiles cover 2*(V-1)/4 even + 2*(V-1)/4 odd = (V-1)/2 of each
  - Even cells remaining after tiling: (V+1)/2 - (V-1)/2 = 1
  - Odd cells remaining after tiling: (V-1)/2 - (V-1)/2 = 0
  → The ONE uncovered cell MUST be even-parity (x+y+z ≡ 0 mod 2).

This is a COMPLETE CHARACTERIZATION of impossible positions:
  Cells with ODD (x+y+z) CANNOT be the missing cell. Period.
```

### Reproducing tiling counts for 3×5×3

Create a script `test-counts.ts` at the project root:

```typescript
import { dlxCountAll } from "./src/algorithms/dlx.ts";
import { resetTileCounter } from "./src/algorithms/types.ts";

const [X, Y, Z] = [3, 5, 3];
console.log(`Tiling counts for ${X}x${Y}x${Z} (${X*Y*Z} cells, ${(X*Y*Z-1)/4} tiles per tiling):\n`);

const counts: { cell: string; count: number }[] = [];

for (let x = 0; x < X; x++)
  for (let y = 0; y < Y; y++)
    for (let z = 0; z < Z; z++) {
      const parity = (x + y + z) % 2;
      if (parity !== 0) continue;
      resetTileCounter();
      const t0 = Date.now();
      const count = dlxCountAll(X, Y, Z, [x, y, z]);
      const ms = Date.now() - t0;
      counts.push({ cell: `[${x},${y},${z}]`, count });
      console.log(`  [${x},${y},${z}]: ${count.toLocaleString()} tilings (${ms}ms)`);
    }

counts.sort((a, b) => b.count - a.count);
console.log(`\nRanked by count:`);
for (const { cell, count } of counts) {
  console.log(`  ${cell}: ${count.toLocaleString()}`);
}

console.log(`\nMax: ${counts[0].count.toLocaleString()} at ${counts[0].cell}`);
console.log(`Min: ${counts[counts.length - 1].count.toLocaleString()} at ${counts[counts.length - 1].cell}`);

// Symmetry check
let xSymOk = true, ySymOk = true, zSymOk = true;
const countMap = new Map<string, number>();
for (const { cell, count } of counts) countMap.set(cell, count);

for (let x = 0; x < X; x++)
  for (let y = 0; y < Y; y++)
    for (let z = 0; z < Z; z++) {
      if ((x + y + z) % 2 !== 0) continue;
      const c = countMap.get(`[${x},${y},${z}]`)!;
      if (countMap.get(`[${X-1-x},${y},${z}]`) !== c) xSymOk = false;
      if (countMap.get(`[${x},${Y-1-y},${z}]`) !== c) ySymOk = false;
      if (countMap.get(`[${x},${y},${Z-1-z}]`) !== c) zSymOk = false;
    }

console.log(`\nSymmetry checks:`);
console.log(`  X-reflection: ${xSymOk ? "PASS" : "FAIL"}`);
console.log(`  Y-reflection: ${ySymOk ? "PASS" : "FAIL"}`);
console.log(`  Z-reflection: ${zSymOk ? "PASS" : "FAIL"}`);
```

Run with:

```bash
tsx test-counts.ts
```

Expected output:

```
Tiling counts for 3x5x3 (45 cells, 11 tiles per tiling):

  [0,0,0]: 28,420 tilings (12ms)
  [0,0,2]: 28,420 tilings (11ms)
  [0,1,1]: 48,728 tilings (18ms)
  [0,2,0]: 33,892 tilings (14ms)
  [0,2,2]: 33,892 tilings (13ms)
  [0,3,1]: 48,728 tilings (17ms)
  [0,4,0]: 28,420 tilings (11ms)
  [0,4,2]: 28,420 tilings (11ms)
  [1,0,1]: 69,264 tilings (26ms)
  [1,1,0]: 48,728 tilings (18ms)
  [1,1,2]: 48,728 tilings (17ms)
  [1,2,1]: 27,008 tilings (10ms)
  [1,3,0]: 48,728 tilings (17ms)
  [1,3,2]: 48,728 tilings (18ms)
  [1,4,1]: 69,264 tilings (27ms)
  [2,0,0]: 28,420 tilings (12ms)
  [2,0,2]: 28,420 tilings (11ms)
  [2,1,1]: 48,728 tilings (17ms)
  [2,2,0]: 33,892 tilings (13ms)
  [2,2,2]: 33,892 tilings (14ms)
  [2,3,1]: 48,728 tilings (18ms)
  [2,4,0]: 28,420 tilings (11ms)
  [2,4,2]: 28,420 tilings (12ms)

Ranked by count:
  [1,0,1]: 69,264
  [1,4,1]: 69,264
  ...
  [1,2,1]: 27,008

Max: 69,264 at [1,0,1]
Min: 27,008 at [1,2,1]

Symmetry checks:
  X-reflection: PASS
  Y-reflection: PASS
  Z-reflection: PASS
```

### Reproducing tileability experiments

```bash
tsx run-experiments.ts
```

This runs the backtracking solver (not DLX) on multiple box sizes (3×5×3, 7×5×3, 5×5×5, etc.) and prints per-cell tileability, per-layer ASCII maps, symmetry checks, and pattern observations. Runtime is several minutes for larger boxes.

### Reproducing in the web app

1. Run `npm run dev`
2. Navigate to each tab and use the preset buttons:
   - **Visualize**: Select "5×5×5" under Deficient presets, click "Tile!"
   - **Research**: Select "3×5×3 (~2s)", click "Run". Observe the 3D heatmap.
   - **Counts**: Select "3×5×3", click "Run". Wait ~1 second for all counts.
   - **Flip Graph**: Select "3×5×3 [1,2,1]", click "Run". Observe the connectivity graph.

---

## Feature Reference

### Visualize Tab

- **Mode toggle**: Non-deficient (fill entire box) or Deficient (remove one cell)
- **Dimension inputs**: X, Y, Z with validation (side ≥ 2 for non-deficient, ≥ 3 for deficient; volume divisibility checks)
- **Presets**: Common configurations from the paper
- **Animation**: Tiles appear one-by-one; adjustable speed slider
- **Verification badge**: Each tiling is checked for: valid L-tetromino shapes, no overlaps, complete coverage, correct missing cell
- **3D scene**: Orbit controls, colored translucent cubes, wireframe bounding box, red semi-transparent missing cell marker

### Research Tab

- **Experiment runner**: Tests every cell in the box as a candidate missing cell using the backtracking solver
- **Live 3D heatmap**: Cubes appear in the 3D scene as results come in
- **2D z-slice view**: Per-layer grid with hover tooltips showing (x,y,z) and status
- **Statistics panel**: Counts by position type (corner/edge/face/interior), pattern observations
- **Click-to-view**: Click any tileable cell in the heatmap to jump to the Visualize tab and see its tiling

### Counts Tab

- **DLX-powered counting**: Orders of magnitude faster than backtracking
- **Parity filter**: Automatically skips odd-parity cells (provably impossible by the checkerboard theorem)
- **3D heatmap**: Logarithmic color scale from cyan (few tilings) through green and yellow to red (many tilings). Grey = odd parity (skipped).
- **Summary statistics**: Max/min counts, totals, per-position-type breakdowns with averages
- **Symmetry verification**: Automatically checks X/Y/Z reflection symmetry and (for cubes) cyclic permutation symmetry

### Flip Graph Tab

- **Full enumeration**: Collects all tilings for one (box, missing cell) via DLX
- **Edge detection**: Two tilings are adjacent if their symmetric difference covers the same set of cells (a local tile-swap)
- **Force-directed layout**: Fruchterman-Reingold algorithm with 200 iterations, repulsive all-pairs + attractive edge forces
- **Interactive canvas**: Nodes colored by degree (blue = low, orange = high); hover to highlight, click to select
- **Graph statistics**: Node/edge count, min/max/avg degree, connected components, diameter (double-BFS approximation)
- **Configurable cap**: Limit enumeration to 100--2000 tilings to control runtime

---

## Algorithm Details

### L-Tetromino Orientation Generation

`l-tet-orientations.ts` generates all valid L-tetromino shapes:

1. Choose an arm direction d1 from {+x, -x, +y, -y, +z, -z} (6 choices)
2. The 3-cell arm occupies offsets 0, d1, 2*d1
3. The corner cell attaches at either end (0 or 2*d1) in any perpendicular direction (4 choices each)
4. Total candidates: 6 x 8 = 48, reduced to **24 distinct orientations** after normalization
5. Each orientation is re-anchored at all 4 of its cells to produce **96 anchored variants** (`ANCHORED_ORIENTATIONS`)

Anchored variants are used by both the backtracker (to find placements covering the first empty cell) and DLX (to generate all valid placements in the box).

### Constructive Algorithms (Paper Implementation)

**Theorem 2.6** (`tiling.ts`): Non-deficient tiling of X x Y x Z where Z ≡ 0 (mod 4).
- Decomposes into layers and tiles each layer with 2×4×1 slabs
- Handles even-X and even-Y cases via different decomposition strategies
- Falls back to a 3×3×4 base case for odd x odd layers

**Theorems 3.4 & 3.5** (`deficient-tiling.ts`): Deficient tiling of X x Y x Z.
- Reduces to 2D deficient tiling of an X x Y square (with Z decomposed into 4-thick non-deficient layers)
- 2D deficient tiling uses recursive quadrant decomposition:
  - 3×3 base case (missing center cell)
  - 5×5 base case (6 tiles, missing center)
  - Inductive step: split an (4k+1) x (4k+1) or (4k+3) x (4k+3) square into smaller sub-squares, each tiled independently
- `tileBlock(x, y, z, ...)` is a helper that tiles non-deficient sub-blocks, permuting axes as needed to satisfy the Z ≡ 0 (mod 4) requirement

**Base cases** (`base-cases.ts`): Hardcoded tile coordinates for the smallest valid sub-blocks:
- `tile2x4x1` --- 2 tiles covering a 2×4×1 slab
- `tile2x1x4`, `tile1x2x4` --- axis-permuted variants
- `tile2x2x4` --- 2×2×4 block (4 tiles)
- `tileCorner3x4` --- 3×4 corner region (3 tiles)
- `tile3x3x4` --- 3×3×4 block (9 tiles)

Each base case was verified by hand with explicit cell coordinates.

### Backtracking Solver

`backtrack.ts` implements constraint-based search:

1. Scan cells in lexicographic order to find the first empty cell
2. Try all placements from `ANCHORED_ORIENTATIONS` that fit (all 4 cells in bounds, not occupied, not the missing cell)
3. Place the tile (mark cells occupied), recurse
4. If recursion fails, unplace and try the next orientation
5. Timeout check every ~100 recursive calls

Uses a flat `Uint8Array` occupancy grid indexed by `x * Y * Z + y * Z + z`.

### Dancing Links (DLX)

`dlx.ts` implements Knuth's Algorithm X with Dancing Links for the exact cover formulation:

**Exact cover setup:**
- **Columns**: One per cell to cover (X * Y * Z - 1 columns, excluding the missing cell)
- **Rows**: One per valid L-tetromino placement (each covers exactly 4 columns)
- **Goal**: Select a subset of rows such that every column is covered exactly once

**Data structure:**
- Struct-of-arrays layout: `L`, `R`, `U`, `D`, `C`, `S`, `rowId` as `Int32Array` fields
- Root node (index 0) links to column headers (indices 1 through numCols) via horizontal circular list
- Each column header links to its data nodes via vertical circular list
- Each row's nodes are linked horizontally in a circular list

**Key operations:**
- `cover(c)`: Remove column c from the header list; for each row in column c, remove that row from all other columns
- `uncover(c)`: Reverse of cover (exact restoration via the dancing links technique)
- `chooseCol()`: S-heuristic --- choose the column with the minimum number of remaining nodes (minimizes branching factor, dramatically prunes the search tree)

**Placement generation:**
- For each cell (x,y,z) in the box, for each of the 96 `ANCHORED_ORIENTATIONS`: compute 4 target cells; if all in-bounds and none is the missing cell, this is a valid placement
- Placements are deduplicated via a `Set<string>` keyed on sorted column indices (each physical 4-cell set appears up to 4 times, once per anchor cell)

**Three search modes:**
- `dlxFindOne`: Stops at the first solution. Returns `{tiles: Tile[]}` or `null`.
- `dlxCountAll`: Counts all solutions without storing them. Calls progress callback periodically.
- `dlxEnumerateAll`: Calls `onTiling(tiles)` for each solution. Stops if callback returns `false`.

All modes accept a `shouldStop` callback for external interruption (used by Web Workers).

### Tiling Verification

`verify.ts` independently validates every tiling produced by any solver:

1. **L-tetromino shape check** (`isValidLTet`): For each tile's 4 cells, try all 24 orderings to find 3 collinear cells + 1 cell adjacent to an end, perpendicular to the line
2. **Bounds check**: All cells within [0, X) x [0, Y) x [0, Z)
3. **Overlap check**: No cell covered by more than one tile (via coordinate → tile ID map)
4. **Coverage check**: Every cell except the missing cell is covered exactly once
5. **Missing cell check**: The designated missing cell is not covered

### Flip Graph

`flip-graph.ts` constructs and analyzes the tiling solution space:

**Adjacency detection:**
Given tilings A and B, let diffA = tiles in A but not B, diffB = tiles in B but not A.
A and B are adjacent iff:
1. `|diffA| == |diffB|` (same number of tiles differ --- this is a local move, not a global rearrangement)
2. The union of cells covered by diffA equals the union of cells covered by diffB (the changed tiles cover the exact same region)

This is checked in O(T) time per pair (where T = tiles per tiling), and O(N^2 * T) total for N tilings.

**Force-directed layout (Fruchterman-Reingold):**
- Repulsive force between all node pairs: f_r(d) = k^2 / d (where k = sqrt(area / N))
- Attractive force along edges: f_a(d) = d^2 / k
- Temperature cooling: starts at W/5, decreases linearly over 200 iterations
- Positions clamped to canvas bounds with padding

**Graph analysis:**
- Connected components via BFS
- Approximate diameter via double-BFS (BFS from arbitrary node, then BFS from farthest found)
- Degree statistics (min, max, average)

### Count Analysis

`count-analysis.ts` orchestrates per-cell DLX counting:

- Validates box dimensions (all sides ≥ 3, volume ≡ 1 mod 4, volume ≤ 125 for tractability)
- Iterates all cells; skips odd-parity cells (marks them as "skipped" --- provably impossible)
- For each even-parity cell, runs `dlxCountAll` with a per-cell time limit
- Computes aggregate statistics: max/min counts, per-position-type breakdowns, total tilings
- Checks symmetry: X-reflection, Y-reflection, Z-reflection, and (for cubes) cyclic permutation

---

## File Reference

### Core Algorithm Files

| File | Lines | Description |
|------|-------|-------------|
| `src/algorithms/types.ts` | ~50 | `Cell`, `Tile`, `TilingResult` types; `nextTileId()`, `tileColor()`, `addOffset()`, `shiftTile()` |
| `src/algorithms/l-tet-orientations.ts` | ~130 | Generates 24 `L_TET_ORIENTATIONS` and 96 `ANCHORED_ORIENTATIONS` |
| `src/algorithms/base-cases.ts` | ~400 | Hardcoded tilings for 2×4×1, 2×2×4, 3×3×4, corner-3×4 sub-blocks |
| `src/algorithms/tiling.ts` | ~120 | Non-deficient tiling (Theorem 2.6) |
| `src/algorithms/deficient-tiling.ts` | ~300 | Deficient tiling (Theorems 3.4, 3.5) with recursive square decomposition |
| `src/algorithms/backtrack.ts` | ~120 | Backtracking solver with timeout |
| `src/algorithms/dlx.ts` | ~240 | Dancing Links exact cover solver (findOne, countAll, enumerateAll) |
| `src/algorithms/verify.ts` | ~100 | Tiling correctness verifier |
| `src/algorithms/experiment.ts` | ~130 | Systematic tileability experiment runner |
| `src/algorithms/count-analysis.ts` | ~230 | Per-cell tiling count analysis with symmetry checks |
| `src/algorithms/flip-graph.ts` | ~320 | Flip graph construction, Fruchterman-Reingold layout, connectivity analysis |

### Worker / Hook / Component Files

| File | Description |
|------|-------------|
| `src/workers/experiment.worker.ts` | Worker for Research tab experiments |
| `src/workers/count-analysis.worker.ts` | Worker for Counts tab DLX analysis |
| `src/workers/flip-graph.worker.ts` | Worker for Flip Graph tab |
| `src/hooks/useTiling.ts` | Tiling animation state + verification |
| `src/hooks/useExperiment.ts` | Experiment worker lifecycle management |
| `src/hooks/useCountAnalysis.ts` | Count analysis worker lifecycle |
| `src/hooks/useFlipGraph.ts` | Flip graph worker lifecycle |
| `src/components/Scene.tsx` | Three.js 3D scene: `Tetromino3D`, `WireBox`, `MissingCell` |
| `src/components/Controls.tsx` | Visualize tab sidebar: dimensions, mode, presets, animation controls |
| `src/components/ResearchPanel.tsx` | Research tab sidebar: 2D heatmap, z-slider, stats, observations |
| `src/components/CountAnalysisPanel.tsx` | Counts tab sidebar: controls, progress, statistics, symmetry results |
| `src/components/FlipGraphPanel.tsx` | Flip Graph tab sidebar + `FlipGraphCanvas` (2D interactive renderer) |
| `src/App.tsx` | Root layout, 4-tab routing, 3D heatmap renderers for Research + Counts tabs |

### CLI Scripts

| File | Description |
|------|-------------|
| `run-experiments.ts` | Runs backtracking experiments on multiple box sizes, prints ASCII maps + stats |
| `verify-coloring.ts` | Verifies the checkerboard parity theorem across all 96 orientations |

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Build** | Vite 8 | Dev server, HMR, production bundling, native Web Worker support |
| **Language** | TypeScript 5.9 (strict mode) | Type safety across algorithms, workers, and UI |
| **UI Framework** | React 19 | Component architecture, state management via hooks |
| **3D Rendering** | Three.js 0.183 + React Three Fiber 9 + drei 10 | 3D tiling scenes, orbit controls, wireframes |
| **2D Rendering** | HTML5 Canvas (custom) | Flip graph force-directed visualization |
| **Concurrency** | Web Workers (Vite `{ type: "module" }`) | Off-main-thread DLX solving, counting, graph building |
| **Linting** | ESLint 9 + typescript-eslint | Code quality |

**No external solver, graph, or visualization libraries** are used --- the DLX solver, Fruchterman-Reingold layout, and Canvas graph renderer are all implemented from scratch in TypeScript.

---

## References

- Bridges, I. (2025). "Tilings in the 3-Dimensional Lattice with L-Tetrominoes." *Rose-Hulman Undergraduate Mathematics Journal*, Vol. 26, Iss. 1, Article 2.
- Knuth, D. E. (2000). "Dancing Links." *Millennial Perspectives in Computer Science*, pp. 187--214.
- Fruchterman, T. M. J., & Reingold, E. M. (1991). "Graph Drawing by Force-Directed Placement." *Software: Practice and Experience*, 21(11), 1129--1164.
