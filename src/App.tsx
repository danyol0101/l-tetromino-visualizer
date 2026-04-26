import { useState } from "react";
import { useTiling } from "./hooks/useTiling";
import { useExperiment } from "./hooks/useExperiment";
import { useCountAnalysis } from "./hooks/useCountAnalysis";
import { useFlipGraph } from "./hooks/useFlipGraph";
import { Scene } from "./components/Scene";
import { Controls } from "./components/Controls";
import { ResearchPanel } from "./components/ResearchPanel";
import { CountAnalysisPanel } from "./components/CountAnalysisPanel";
import { FlipGraphPanel, FlipGraphCanvas } from "./components/FlipGraphPanel";
import { dlxFindOne } from "./algorithms/dlx";
import { resetTileCounter } from "./algorithms/types";
import type { Cell, Tile } from "./algorithms/types";
import "./App.css";

type Tab = "visualize" | "research" | "counts" | "flipgraph";

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("visualize");
  const { state, computeTiling, stopAnimation, showAll } = useTiling();
  const { state: expState, start: startExp, stop: stopExp, reset: resetExp } = useExperiment();
  const { state: countState, start: startCount, stop: stopCount, reset: resetCount } = useCountAnalysis();
  const { state: graphState, start: startGraph, stop: stopGraph, reset: resetGraph, selectNode } = useFlipGraph();

  // Switch to Visualize tab and show a specific tiling
  function viewTiling(dims: [number, number, number], missing: Cell) {
    resetTileCounter();
    const result = dlxFindOne(dims[0], dims[1], dims[2], missing);
    if (result) {
      setActiveTab("visualize");
      computeTiling(dims[0], dims[1], dims[2], "deficient", 80);
    }
  }

  function viewTilingDirect(_tiles: Tile[]) {
    // Inject pre-computed tiles from flip graph node click
    setActiveTab("visualize");
    // Re-run with the same dimensions / missing so the 3D scene refreshes
    if (graphState.dimensions && graphState.missing) {
      computeTiling(
        graphState.dimensions[0],
        graphState.dimensions[1],
        graphState.dimensions[2],
        "deficient",
        80,
      );
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "visualize",  label: "🧱 Visualize" },
    { id: "research",   label: "🔬 Research" },
    { id: "counts",     label: "#️⃣ Counts" },
    { id: "flipgraph",  label: "🕸 Flip Graph" },
  ];

  function tabStyle(tab: Tab): React.CSSProperties {
    const active = activeTab === tab;
    return {
      flex: 1,
      padding: "7px 2px",
      fontSize: 10,
      fontWeight: active ? 700 : 400,
      background: active ? "#e94560" : "#0f1629",
      color: active ? "#fff" : "#666",
      border: "none",
      cursor: "pointer",
      borderBottom: active ? "2px solid #e94560" : "2px solid #1a1a2e",
      transition: "all 0.15s",
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      whiteSpace: "nowrap",
    };
  }

  const showFlipGraph = activeTab === "flipgraph" && graphState.result;
  const showResearch3D = activeTab === "research" && expState.liveStatuses && expState.dimensions;
  const showScene = !showFlipGraph && !showResearch3D && state.allTiles.length > 0;

  return (
    <div style={{ display: "flex", height: "100vh", width: "100vw", overflow: "hidden" }}>
      {/* Sidebar */}
      <div style={{ width: 280, display: "flex", flexDirection: "column", background: "#0f1629", flexShrink: 0 }}>
        {/* Tab bar */}
        <div style={{ display: "flex", borderBottom: "1px solid #1a1a2e" }}>
          {tabs.map((t) => (
            <button key={t.id} style={tabStyle(t.id)} onClick={() => setActiveTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div style={{ flex: 1, overflowY: "auto" }}>
          {activeTab === "visualize" && (
            <Controls
              onTile={computeTiling}
              onStop={stopAnimation}
              onShowAll={showAll}
              isAnimating={state.isAnimating}
              visibleCount={state.visibleCount}
              totalTiles={state.allTiles.length}
              error={state.error}
              verifyResult={state.verifyResult}
            />
          )}
          {activeTab === "research" && (
            <ResearchPanel
              expState={expState}
              onStart={startExp}
              onStop={stopExp}
              onReset={resetExp}
              onViewTiling={viewTiling}
            />
          )}
          {activeTab === "counts" && (
            <CountAnalysisPanel
              countState={countState}
              onStart={startCount}
              onStop={stopCount}
              onReset={resetCount}
            />
          )}
          {activeTab === "flipgraph" && (
            <FlipGraphPanel
              graphState={graphState}
              onStart={startGraph}
              onStop={stopGraph}
              onReset={resetGraph}
              onSelectNode={selectNode}
              onViewTiling={viewTilingDirect}
            />
          )}
        </div>
      </div>

      {/* Main canvas area */}
      <div style={{ flex: 1, position: "relative", background: "#1a1a2e" }}>
        {/* Empty state placeholders */}
        {activeTab === "visualize" && state.allTiles.length === 0 && (
          <EmptyState icon="🧱" msg={<>Select dimensions and press <strong style={{ color: "#e94560" }}>Tile!</strong> to begin</>} />
        )}
        {activeTab === "research" && !expState.liveStatuses && (
          <EmptyState icon="🔬" msg="Run an experiment to see the 3D heatmap" />
        )}
        {activeTab === "counts" && !countState.liveStatuses && (
          <EmptyState icon="#️⃣" msg="Run count analysis to see the tiling count heatmap" />
        )}
        {activeTab === "flipgraph" && !graphState.result && (
          <EmptyState icon="🕸" msg="Build the flip graph to explore tiling connectivity" />
        )}

        {/* Research 3D heatmap */}
        {showResearch3D && (
          <ResearchScene3D dimensions={expState.dimensions!} statuses={expState.liveStatuses!} />
        )}

        {/* Count analysis heatmap */}
        {activeTab === "counts" && countState.liveStatuses && countState.dimensions && (
          <CountHeatmap3D dimensions={countState.dimensions} statuses={countState.liveStatuses} maxCount={countState.result?.stats.maxCount ?? 1} />
        )}

        {/* Flip graph canvas */}
        {showFlipGraph && (
          <FlipGraphCanvas
            result={graphState.result!}
            selectedNode={graphState.selectedNode}
            onSelectNode={selectNode}
            onViewTiling={viewTilingDirect}
          />
        )}

        {/* 3D tiling scene */}
        {showScene && (
          <Scene
            tiles={state.allTiles}
            visibleCount={state.visibleCount}
            dimensions={state.dimensions}
            missingCell={state.missingCell}
          />
        )}
      </div>
    </div>
  );
}

// ── Shared helpers ─────────────────────────────────────────────────────────────

function EmptyState({ icon, msg }: { icon: string; msg: React.ReactNode }) {
  return (
    <div style={{
      position: "absolute", inset: 0, display: "flex", alignItems: "center",
      justifyContent: "center", color: "#555", fontFamily: "system-ui",
      fontSize: 16, flexDirection: "column", gap: 12, background: "#1a1a2e",
    }}>
      <div style={{ fontSize: 48 }}>{icon}</div>
      <div>{msg}</div>
    </div>
  );
}

// ── Research 3D heatmap (unchanged from original) ─────────────────────────────

import { Canvas } from "@react-three/fiber";
import { OrbitControls, Edges } from "@react-three/drei";
import type { CellStatus } from "./algorithms/experiment";

const STATUS_3D_COLOR: Record<CellStatus, string> = {
  tileable:       "#22c55e",
  "not-tileable": "#ef4444",
  timeout:        "#f59e0b",
  pending:        "#1e293b",
};

function ResearchScene3D({ dimensions, statuses }: { dimensions: [number, number, number]; statuses: CellStatus[] }) {
  const [X, Y, Z] = dimensions;
  const dist = Math.max(X, Y, Z) * 2.5;
  return (
    <Canvas camera={{ position: [dist, dist * 0.8, dist], fov: 45, near: 0.1, far: 1000 }} style={{ background: "#0a0f1e" }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[10, 15, 10]} intensity={0.6} />
      <OrbitControls target={[X / 2, Y / 2, Z / 2]} enableDamping dampingFactor={0.05} />
      <mesh position={[X / 2, Y / 2, Z / 2]}>
        <boxGeometry args={[X, Y, Z]} />
        <meshBasicMaterial transparent opacity={0} />
        <Edges color="#334155" lineWidth={1} />
      </mesh>
      {Array.from({ length: X }, (_, xi) =>
        Array.from({ length: Y }, (_, yi) =>
          Array.from({ length: Z }, (_, zi) => {
            const i = xi * Y * Z + yi * Z + zi;
            const s = statuses[i] ?? "pending";
            if (s === "pending") return null;
            const opacity = s === "tileable" ? 0.85 : s === "not-tileable" ? 0.6 : 0.5;
            return (
              <mesh key={`${xi}-${yi}-${zi}`} position={[xi + 0.5, yi + 0.5, zi + 0.5]}>
                <boxGeometry args={[0.88, 0.88, 0.88]} />
                <meshStandardMaterial color={STATUS_3D_COLOR[s]} transparent opacity={opacity} roughness={0.5} />
              </mesh>
            );
          })
        )
      )}
    </Canvas>
  );
}

// ── Count analysis 3D heatmap ──────────────────────────────────────────────────

import type { CountStatus } from "./algorithms/count-analysis";

function CountHeatmap3D({
  dimensions,
  statuses,
  maxCount,
}: {
  dimensions: [number, number, number];
  statuses: CountStatus[];
  maxCount: number;
}) {
  const [X, Y, Z] = dimensions;
  const dist = Math.max(X, Y, Z) * 2.5;

  function colorForStatus(s: CountStatus): { color: string; opacity: number } | null {
    if (s.kind === "pending") return null;
    if (s.kind === "skipped") return { color: "#374151", opacity: 0.3 };  // grey = provably impossible
    if (s.kind === "zero")    return { color: "#ef4444", opacity: 0.6 };  // red = no tiling
    if (s.kind === "timeout") return { color: "#f59e0b", opacity: 0.5 };  // amber = timed out
    // counted: map count logarithmically to blue→green→yellow→orange
    const logCount = Math.log1p(s.count);
    const logMax   = Math.log1p(maxCount || 1);
    const t = logMax > 0 ? logCount / logMax : 0;
    // Interpolate: low=cyan (180°), high=red (0°) through green (120°) and yellow (60°)
    const hue = Math.round((1 - t) * 180);
    const sat = 70, lit = 50 + Math.round(t * 10);
    return { color: `hsl(${hue},${sat}%,${lit}%)`, opacity: 0.75 + t * 0.2 };
  }

  return (
    <Canvas camera={{ position: [dist, dist * 0.8, dist], fov: 45, near: 0.1, far: 1000 }} style={{ background: "#0a0f1e" }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[10, 15, 10]} intensity={0.6} />
      <OrbitControls target={[X / 2, Y / 2, Z / 2]} enableDamping dampingFactor={0.05} />
      <mesh position={[X / 2, Y / 2, Z / 2]}>
        <boxGeometry args={[X, Y, Z]} />
        <meshBasicMaterial transparent opacity={0} />
        <Edges color="#334155" lineWidth={1} />
      </mesh>
      {Array.from({ length: X }, (_, xi) =>
        Array.from({ length: Y }, (_, yi) =>
          Array.from({ length: Z }, (_, zi) => {
            const i = xi * Y * Z + yi * Z + zi;
            const s = statuses[i];
            const c = colorForStatus(s);
            if (!c) return null;
            return (
              <mesh key={`${xi}-${yi}-${zi}`} position={[xi + 0.5, yi + 0.5, zi + 0.5]}>
                <boxGeometry args={[0.88, 0.88, 0.88]} />
                <meshStandardMaterial color={c.color} transparent opacity={c.opacity} roughness={0.4} />
              </mesh>
            );
          })
        )
      )}
    </Canvas>
  );
}
