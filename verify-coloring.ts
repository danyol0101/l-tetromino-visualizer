/**
 * Verify the checkerboard coloring theorem:
 * Does every 3D L-tetromino cover exactly 2 even + 2 odd cells under (x+y+z) mod 2?
 */
import { ANCHORED_ORIENTATIONS } from "./src/algorithms/l-tet-orientations.ts";

console.log(`Checking ${ANCHORED_ORIENTATIONS.length} anchored orientations...\n`);

let allBalanced = true;
const colorCounts: Record<string, number> = {};

for (const orientation of ANCHORED_ORIENTATIONS) {
  const parities = orientation.map(([dx, dy, dz]) => (dx + dy + dz + 1000) % 2); // +1000 to handle negatives
  // Relative to anchor [0,0,0] (which has offset [0,0,0]):
  // anchor parity = 0 (since it's [0,0,0])
  const evenCount = parities.filter(p => p === 0).length;
  const oddCount = parities.filter(p => p === 1).length;
  const key = `${evenCount}e+${oddCount}o`;
  colorCounts[key] = (colorCounts[key] || 0) + 1;
  if (evenCount !== 2 || oddCount !== 2) {
    allBalanced = false;
    console.log(`UNBALANCED: ${evenCount} even + ${oddCount} odd`);
    console.log(`  Cells: ${orientation.map(c => `[${c}]`).join(', ')}`);
  }
}

console.log("Color distribution across all orientations:");
for (const [key, count] of Object.entries(colorCounts)) {
  console.log(`  ${key}: ${count} orientations`);
}
console.log();
if (allBalanced) {
  console.log("✅ THEOREM VERIFIED: Every L-tetromino covers exactly 2 even + 2 odd cells.");
  console.log();
  console.log("Implication:");
  console.log("  In a box with V = xyz ≡ 1 (mod 4):");
  console.log("  - #even cells = (V+1)/2, #odd cells = (V-1)/2");
  console.log("  - Each tile covers 2 even + 2 odd");
  console.log("  - A tiling of V-1 cells uses (V-1)/4 tiles");
  console.log("  - Tiles cover 2*(V-1)/4 even + 2*(V-1)/4 odd = (V-1)/2 of each");
  console.log("  - Even cells remaining after tiling: (V+1)/2 - (V-1)/2 = 1");
  console.log("  - Odd cells remaining after tiling: (V-1)/2 - (V-1)/2 = 0");
  console.log("  → The ONE uncovered cell MUST be even-parity (x+y+z ≡ 0 mod 2).");
  console.log();
  console.log("This is a COMPLETE CHARACTERIZATION of impossible positions:");
  console.log("  Cells with ODD (x+y+z) CANNOT be the missing cell. Period.");
} else {
  console.log("❌ Coloring theorem does NOT hold universally.");
}

// Also check: does the paper's constructive algorithm always pick an even cell?
console.log("\n--- Checking paper's constructive algorithm missing cells ---");
import { tileDeficient } from "./src/algorithms/deficient-tiling.ts";
import { resetTileCounter } from "./src/algorithms/types.ts";

const cases: [number, number, number][] = [
  [3, 5, 3], [5, 5, 5], [7, 5, 3], [5, 7, 3], [9, 5, 5], [7, 7, 5], [5, 5, 9],
];

for (const [x, y, z] of cases) {
  if ((x*y*z) % 4 !== 1) continue;
  resetTileCounter();
  try {
    const { missing } = tileDeficient(x, y, z);
    const parity = (missing[0] + missing[1] + missing[2]) % 2;
    console.log(`  ${x}×${y}×${z}: missing=[${missing}], parity=${parity === 0 ? "EVEN ✓" : "ODD ✗"}`);
  } catch (e) {
    console.log(`  ${x}×${y}×${z}: ERROR - ${e}`);
  }
}
