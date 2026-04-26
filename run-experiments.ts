/**
 * Command-line experiment runner.
 * Runs the backtracking solver on multiple boxes and prints results.
 */

import { solveTiling, classifyPosition } from "./src/algorithms/backtrack.ts";
import { resetTileCounter } from "./src/algorithms/types.ts";
import { ANCHORED_ORIENTATIONS } from "./src/algorithms/l-tet-orientations.ts";

type CellStatus = "tileable" | "not-tileable" | "timeout";

interface BoxResult {
  dims: [number, number, number];
  results: Map<string, CellStatus>;
  tileable: number;
  notTileable: number;
  timedOut: number;
  total: number;
  byType: Record<string, { total: number; tileable: number }>;
}

function runBox(X: number, Y: number, Z: number, timeLimit = 5000): BoxResult {
  const results = new Map<string, CellStatus>();
  const byType: Record<string, { total: number; tileable: number }> = {
    corner: { total: 0, tileable: 0 },
    edge: { total: 0, tileable: 0 },
    face: { total: 0, tileable: 0 },
    interior: { total: 0, tileable: 0 },
  };
  let tileable = 0, notTileable = 0, timedOut = 0;

  for (let x = 0; x < X; x++) {
    for (let y = 0; y < Y; y++) {
      for (let z = 0; z < Z; z++) {
        resetTileCounter();
        const result = solveTiling(X, Y, Z, [x, y, z], timeLimit);
        const pt = classifyPosition(x, y, z, X, Y, Z);
        byType[pt].total++;

        let status: CellStatus;
        if (result === "timeout") { status = "timeout"; timedOut++; }
        else if (result === null) { status = "not-tileable"; notTileable++; }
        else { status = "tileable"; tileable++; byType[pt].tileable++; }

        results.set(`${x},${y},${z}`, status);
      }
    }
  }

  return { dims: [X, Y, Z], results, tileable, notTileable, timedOut, total: X * Y * Z, byType };
}

function printResult(r: BoxResult) {
  const [X, Y, Z] = r.dims;
  console.log(`\n${"=".repeat(60)}`);
  console.log(`Box: ${X}×${Y}×${Z}   Volume: ${X*Y*Z}   Tiles needed: ${(X*Y*Z-1)/4}`);
  console.log(`${"=".repeat(60)}`);
  console.log(`Tileable positions:    ${r.tileable} / ${r.total} (${(100*r.tileable/r.total).toFixed(1)}%)`);
  console.log(`Not tileable:          ${r.notTileable}`);
  if (r.timedOut > 0) console.log(`Timed out:             ${r.timedOut}`);
  console.log("");
  console.log("By position type:");
  for (const [pt, d] of Object.entries(r.byType)) {
    if (d.total > 0) {
      const pct = d.total > 0 ? (100 * d.tileable / d.total).toFixed(0) : "—";
      console.log(`  ${pt.padEnd(10)}: ${d.tileable}/${d.total} tileable (${pct}%)`);
    }
  }

  // Print per-layer summary
  console.log("\nPer z-layer tileability:");
  for (let z = 0; z < Z; z++) {
    let row = `  z=${z}: `;
    for (let y = Y-1; y >= 0; y--) {
      for (let x = 0; x < X; x++) {
        const s = r.results.get(`${x},${y},${z}`);
        row += s === "tileable" ? "■" : s === "timeout" ? "?" : "·";
      }
      if (y > 0) row += "  ";
    }
    console.log(row);
  }
  console.log("  (■ = tileable, · = not tileable)");

  // Symmetry check for cubes
  if (X === Y && Y === Z) {
    checkCubicSymmetry(r);
  }
  if (X === Z && Y !== X) {
    checkReflectionSymmetry(r, X, Y, Z);
  }

  // Pattern observations
  console.log("\nObservations:");
  if (r.tileable === r.total) {
    console.log("  *** ALL positions are tileable — open question answered YES for this box! ***");
  } else if (r.notTileable === r.total) {
    console.log("  No positions are tileable.");
  }
  if (r.byType.corner.tileable === 0 && r.byType.corner.total > 0) {
    console.log("  Corners: NONE are tileable.");
  }
  if (r.byType.edge.tileable === 0 && r.byType.edge.total > 0) {
    console.log("  Edges: NONE are tileable.");
  }
  if (r.byType.face.tileable === 0 && r.byType.face.total > 0) {
    console.log("  Face cells: NONE are tileable.");
  }
  if (r.byType.interior.total > 0 && r.byType.interior.tileable === r.byType.interior.total) {
    console.log("  Interior: ALL are tileable.");
  }
}

function checkCubicSymmetry(r: BoxResult) {
  const [X] = r.dims;
  // Check: if (x,y,z) is tileable, is (y,z,x) tileable? (cyclic permutation)
  let symOk = true;
  for (const [key, status] of r.results) {
    const [x, y, z] = key.split(",").map(Number);
    const rotated = r.results.get(`${y},${z},${x}`);
    if (rotated !== status) { symOk = false; break; }
  }
  console.log(`\nCyclic symmetry (x,y,z)→(y,z,x): ${symOk ? "YES ✓" : "NO ✗"}`);

  // Check: if (x,y,z) is tileable, is (X-1-x,y,z) tileable? (x-reflection)
  let refXOk = true;
  for (const [key, status] of r.results) {
    const [x, y, z] = key.split(",").map(Number);
    const ref = r.results.get(`${X-1-x},${y},${z}`);
    if (ref !== status) { refXOk = false; break; }
  }
  console.log(`X-reflection symmetry:            ${refXOk ? "YES ✓" : "NO ✗"}`);
}

function checkReflectionSymmetry(r: BoxResult, X: number, Y: number, Z: number) {
  // X=Z symmetry: check (x,y,z) ↔ (z,y,x)
  let ok = true;
  for (const [key, status] of r.results) {
    const [x, y, z] = key.split(",").map(Number);
    const ref = r.results.get(`${z},${y},${x}`);
    if (ref !== status) { ok = false; break; }
  }
  console.log(`\nX-Z reflection symmetry: ${ok ? "YES ✓" : "NO ✗"}`);
}

// Check how many distinct L-tet orientations were generated
console.log(`L-tetromino orientations loaded: ${ANCHORED_ORIENTATIONS.length} anchored variants`);
console.log("");

// Run experiments
const boxes: [number, number, number][] = [
  [3, 5, 3],   // Lemma 3.2 base case — smallest valid box
  [7, 5, 3],   // Theorem 3.4 case
  [5, 5, 5],   // All sides ≡ 1 mod 4
  [7, 7, 5],   // Two sides ≡ 3, one ≡ 1 (larger)
  [5, 9, 5],   // All ≡ 1 mod 4, non-cubic
  [3, 9, 3],   // Two ≡ 3, one ≡ 1
];

for (const [X, Y, Z] of boxes) {
  const vol = X * Y * Z;
  if (vol % 4 !== 1) { console.log(`Skipping ${X}×${Y}×${Z}: vol=${vol} not ≡ 1 mod 4`); continue; }
  console.log(`\nRunning ${X}×${Y}×${Z} (${vol} cells)...`);
  const start = Date.now();
  const result = runBox(X, Y, Z, 8000);
  console.log(`  Done in ${((Date.now()-start)/1000).toFixed(1)}s`);
  printResult(result);
}
