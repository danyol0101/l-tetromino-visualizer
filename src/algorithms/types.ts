// A single unit cube position in the 3D grid
export type Cell = [number, number, number]; // [x, y, z]

// An L-tetromino: exactly 4 cells
export interface Tile {
  id: number;
  cells: [Cell, Cell, Cell, Cell];
  color: string;
}

// Offset applied when placing tiles into a subregion
export type Offset = [number, number, number];

// Result of a tiling computation
export interface TilingResult {
  tiles: Tile[];
  dimensions: [number, number, number];
  missingCell: Cell | null; // null for non-deficient
  valid: boolean;
  errorMessage?: string;
}

// Counter for generating unique tile IDs
let tileCounter = 0;
export function resetTileCounter() {
  tileCounter = 0;
}
export function nextTileId() {
  return ++tileCounter;
}

// Generate a visually distinct HSL color for tile index i
export function tileColor(i: number): string {
  const hue = (i * 137.508) % 360; // golden angle for perceptual spread
  return `hsl(${hue.toFixed(0)}, 70%, 55%)`;
}

// Add an offset [ox, oy, oz] to a cell [x, y, z]
export function addOffset(cell: Cell, offset: Offset): Cell {
  return [cell[0] + offset[0], cell[1] + offset[1], cell[2] + offset[2]];
}

// Apply an offset to all 4 cells of a tile
export function shiftTile(tile: Tile, offset: Offset): Tile {
  return {
    ...tile,
    cells: tile.cells.map((c) => addOffset(c, offset)) as [Cell, Cell, Cell, Cell],
  };
}
