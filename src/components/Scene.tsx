import { Canvas } from "@react-three/fiber";
import { OrbitControls, Edges } from "@react-three/drei";
import type { Tile, Cell } from "../algorithms/types";

interface Tetromino3DProps {
  tile: Tile;
}

function Tetromino3D({ tile }: Tetromino3DProps) {
  return (
    <group>
      {tile.cells.map(([x, y, z], i) => (
        <mesh key={i} position={[x + 0.5, y + 0.5, z + 0.5]}>
          <boxGeometry args={[0.92, 0.92, 0.92]} />
          <meshStandardMaterial color={tile.color} roughness={0.4} metalness={0.1} />
        </mesh>
      ))}
    </group>
  );
}

interface WireBoxProps {
  dimensions: [number, number, number];
}

function WireBox({ dimensions }: WireBoxProps) {
  const [X, Y, Z] = dimensions;
  return (
    <mesh position={[X / 2, Y / 2, Z / 2]}>
      <boxGeometry args={[X, Y, Z]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0} />
      <Edges color="#888888" lineWidth={1} />
    </mesh>
  );
}

interface MissingCellProps {
  cell: Cell;
}

function MissingCell({ cell }: MissingCellProps) {
  const [x, y, z] = cell;
  return (
    <mesh position={[x + 0.5, y + 0.5, z + 0.5]}>
      <boxGeometry args={[0.92, 0.92, 0.92]} />
      <meshStandardMaterial
        color="#ff4444"
        transparent
        opacity={0.3}
        wireframe={false}
      />
      <Edges color="#ff4444" lineWidth={2} />
    </mesh>
  );
}

interface SceneProps {
  tiles: Tile[];
  visibleCount: number;
  dimensions: [number, number, number];
  missingCell: Cell | null;
}

export function Scene({ tiles, visibleCount, dimensions, missingCell }: SceneProps) {
  const [X, Y, Z] = dimensions;
  const cameraDistance = Math.max(X, Y, Z) * 2.2;

  return (
    <Canvas
      camera={{
        position: [cameraDistance, cameraDistance * 0.8, cameraDistance],
        fov: 45,
        near: 0.1,
        far: 1000,
      }}
      style={{ background: "#1a1a2e" }}
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 20, 10]} intensity={0.8} castShadow />
      <directionalLight position={[-5, -10, -5]} intensity={0.2} />

      <OrbitControls
        target={[X / 2, Y / 2, Z / 2]}
        enableDamping
        dampingFactor={0.05}
      />

      <WireBox dimensions={dimensions} />

      {missingCell && <MissingCell cell={missingCell} />}

      {tiles.slice(0, visibleCount).map(tile => (
        <Tetromino3D key={tile.id} tile={tile} />
      ))}
    </Canvas>
  );
}
