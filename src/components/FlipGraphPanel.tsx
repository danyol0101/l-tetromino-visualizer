/**
 * Flip Graph Panel — sidebar controls + inline Canvas graph renderer.
 *
 * The sidebar handles input / controls / stats.
 * The full-canvas interactive graph lives in <FlipGraphCanvas>.
 */

import { useState, useRef, useEffect, useCallback } from "react";
import type { FlipGraphState } from "../hooks/useFlipGraph";
import { validateFlipGraph } from "../algorithms/flip-graph";
import type { Cell, Tile } from "../algorithms/types";

interface Props {
  graphState: FlipGraphState;
  onStart: (X: number, Y: number, Z: number, missing: Cell, maxTilings: number) => void;
  onStop: () => void;
  onReset: () => void;
  onSelectNode: (idx: number | null) => void;
  /** Called when user clicks a node — show that tiling in 3D */
  onViewTiling: (tiles: Tile[]) => void;
}

const PRESETS: { label: string; dims: [number, number, number]; missing: Cell }[] = [
  { label: "3×5×3 [1,2,1]", dims: [3, 5, 3], missing: [1, 2, 1] },
  { label: "3×5×3 [0,0,0]", dims: [3, 5, 3], missing: [0, 0, 0] },
  { label: "3×3×5 [1,1,2]", dims: [3, 3, 5], missing: [1, 1, 2] },
  { label: "5×5×5 [2,2,2]", dims: [5, 5, 5], missing: [2, 2, 2] },
];

const MAX_TILINGS_OPTS = [100, 500, 1000, 2000];

const PANEL: React.CSSProperties = {
  padding: "12px 14px",
  display: "flex",
  flexDirection: "column",
  gap: 10,
  color: "#c8d6e5",
  fontFamily: "'Segoe UI', system-ui, sans-serif",
  fontSize: 12,
};

const SECTION: React.CSSProperties = {
  background: "#131b2e",
  borderRadius: 6,
  padding: "10px 12px",
};

const LABEL: React.CSSProperties = { color: "#7f9ab5", marginBottom: 4 };

function Btn({ children, onClick, disabled, color = "#2563eb" }: {
  children: React.ReactNode; onClick: () => void; disabled?: boolean; color?: string;
}) {
  return (
    <button
      onClick={onClick} disabled={disabled}
      style={{
        padding: "6px 12px", background: disabled ? "#1e2a3a" : color,
        border: "none", borderRadius: 5, color: disabled ? "#4a5a6a" : "#fff",
        cursor: disabled ? "default" : "pointer", fontSize: 12, fontWeight: 600,
      }}
    >
      {children}
    </button>
  );
}

function DimInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: 14, color: "#7f9ab5" }}>{label}</span>
      <input
        type="number" min={3} max={9} step={2} value={value}
        onChange={(e) => onChange(parseInt(e.target.value) || 3)}
        style={{
          width: 48, padding: "3px 6px", background: "#0f1629", border: "1px solid #2a3a55",
          borderRadius: 4, color: "#c8d6e5", fontSize: 12,
        }}
      />
    </div>
  );
}

function CellInput({ label, value, onChange, max }: {
  label: string; value: number; onChange: (n: number) => void; max: number;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: 14, color: "#7f9ab5" }}>{label}</span>
      <input
        type="number" min={0} max={max - 1} value={value}
        onChange={(e) => onChange(parseInt(e.target.value) ?? 0)}
        style={{
          width: 48, padding: "3px 6px", background: "#0f1629", border: "1px solid #2a3a55",
          borderRadius: 4, color: "#c8d6e5", fontSize: 12,
        }}
      />
    </div>
  );
}

export function FlipGraphPanel({ graphState, onStart, onStop, onReset, onSelectNode, onViewTiling: _onViewTiling }: Props) {
  const [X, setX] = useState(3);
  const [Y, setY] = useState(5);
  const [Z, setZ] = useState(3);
  const [mx, setMx] = useState(1);
  const [my, setMy] = useState(2);
  const [mz, setMz] = useState(1);
  const [maxTilings, setMaxTilings] = useState(500);

  const err = validateFlipGraph(X, Y, Z);
  const isRunning = ["enumerating", "building-edges", "layout"].includes(graphState.phase);
  const isDone = graphState.phase === "done" || graphState.phase === "stopped";

  function applyPreset(p: typeof PRESETS[0]) {
    setX(p.dims[0]); setY(p.dims[1]); setZ(p.dims[2]);
    setMx(p.missing[0]); setMy(p.missing[1]); setMz(p.missing[2]);
  }

  function handleStart() {
    if (err) return;
    onStart(X, Y, Z, [mx, my, mz], maxTilings);
  }

  const phaseLabel: Record<string, string> = {
    enumerating: `Enumerating tilings… (${graphState.tilingsDone} found)`,
    "building-edges": `Building edges… (${graphState.edgesDone}/${graphState.edgesTotal} nodes processed)`,
    layout: `Running force layout… (iter ${graphState.layoutIteration}/200)`,
  };

  return (
    <div style={PANEL}>
      <div style={{ fontWeight: 700, fontSize: 13, color: "#e2e8f0" }}>
        🕸 Tiling Flip Graph
      </div>
      <div style={{ color: "#7f9ab5", fontSize: 11, lineHeight: 1.5 }}>
        Each <strong>node</strong> is a distinct tiling. An <strong>edge</strong> connects
        two tilings that differ by a local tile-swap (same region, different arrangement).
        Click any node to view that tiling in 3D.
      </div>

      {/* Dimensions */}
      <div style={SECTION}>
        <div style={LABEL}>Box dimensions</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <DimInput label="X" value={X} onChange={setX} />
          <DimInput label="Y" value={Y} onChange={setY} />
          <DimInput label="Z" value={Z} onChange={setZ} />
        </div>
        <div style={LABEL}>Missing cell [x, y, z]</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <CellInput label="x" value={mx} onChange={setMx} max={X} />
          <CellInput label="y" value={my} onChange={setMy} max={Y} />
          <CellInput label="z" value={mz} onChange={setMz} max={Z} />
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => applyPreset(p)}
              style={{
                padding: "3px 7px", background: "#1a2a3e", border: "1px solid #2a3a55",
                borderRadius: 4, color: "#94a8be", fontSize: 10, cursor: "pointer",
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        {err && <div style={{ color: "#f87171", marginTop: 6, fontSize: 11 }}>{err}</div>}
      </div>

      {/* Max tilings */}
      <div style={SECTION}>
        <div style={LABEL}>Max tilings to enumerate</div>
        <div style={{ display: "flex", gap: 6 }}>
          {MAX_TILINGS_OPTS.map((m) => (
            <button
              key={m}
              onClick={() => setMaxTilings(m)}
              style={{
                padding: "3px 8px",
                background: maxTilings === m ? "#1e40af" : "#1a2a3e",
                border: "1px solid #2a3a55", borderRadius: 4,
                color: maxTilings === m ? "#bfdbfe" : "#94a8be",
                fontSize: 11, cursor: "pointer",
              }}
            >
              {m}
            </button>
          ))}
        </div>
        <div style={{ color: "#5a7a9a", fontSize: 10, marginTop: 4 }}>
          Large graphs are slow — start with ≤500 for exploration.
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: "flex", gap: 8 }}>
        {!isRunning && (
          <Btn onClick={handleStart} disabled={!!err} color="#16a34a">▶ Run</Btn>
        )}
        {isRunning && <Btn onClick={onStop} color="#dc2626">■ Stop</Btn>}
        {(isRunning || isDone) && <Btn onClick={onReset} color="#374151">↺ Reset</Btn>}
      </div>

      {/* Phase status */}
      {isRunning && (
        <div style={{ ...SECTION, color: "#93c5fd", fontSize: 11 }}>
          {phaseLabel[graphState.phase] ?? "Working…"}
          <div style={{ background: "#0f1629", borderRadius: 3, height: 5, marginTop: 6, overflow: "hidden" }}>
            <div style={{
              height: "100%", background: "linear-gradient(90deg, #6366f1, #8b5cf6)",
              width: graphState.phase === "building-edges" && graphState.edgesTotal > 0
                ? `${(100 * graphState.edgesDone / graphState.edgesTotal).toFixed(0)}%`
                : "60%",
              transition: "width 0.4s",
              animation: graphState.phase !== "building-edges" ? "pulse 1.5s ease-in-out infinite" : undefined,
            }} />
          </div>
        </div>
      )}

      {/* Stats */}
      {isDone && graphState.result && (
        <GraphStats result={graphState.result} />
      )}

      {/* Selected node info */}
      {graphState.selectedNode !== null && graphState.result && (
        <div style={SECTION}>
          <div style={{ color: "#e2e8f0", fontWeight: 600, marginBottom: 4 }}>
            Node #{graphState.selectedNode}
          </div>
          <div style={{ color: "#94a8be", fontSize: 11 }}>
            Degree: {graphState.result.edges[graphState.selectedNode]?.length ?? 0} edges
          </div>
          <div style={{ marginTop: 6 }}>
            <Btn onClick={() => onSelectNode(null)} color="#374151">✕ Deselect</Btn>
          </div>
        </div>
      )}

      {graphState.error && (
        <div style={{ color: "#f87171", fontSize: 11 }}>Error: {graphState.error}</div>
      )}
    </div>
  );
}

function GraphStats({ result }: { result: NonNullable<FlipGraphState["result"]> }) {
  const s = result.stats;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={SECTION}>
        <div style={{ fontWeight: 700, color: "#e2e8f0", marginBottom: 6 }}>
          Graph — {result.dimensions.join("×")} missing [{result.missing.join(",")}]
        </div>
        <StatRow label="Tilings (nodes)" value={s.nodeCount} />
        <StatRow label="Flip edges" value={s.edgeCount} />
        <StatRow label="Min degree" value={s.minDegree} />
        <StatRow label="Max degree" value={s.maxDegree} />
        <StatRow label="Avg degree" value={s.avgDegree.toFixed(2)} />
        <StatRow label="Connected?" value={s.isConnected ? "Yes ✅" : `No (${s.components} components) ❌`} />
        <StatRow label="Diameter" value={s.diameter} />
      </div>

      <div style={{ ...SECTION, background: "#0d1f3a", borderLeft: "3px solid #8b5cf6" }}>
        <div style={{ color: "#c4b5fd", fontSize: 11, lineHeight: 1.6 }}>
          <strong>What this tells us:</strong> A <em>connected</em> flip graph means any
          tiling can be transformed into any other through local moves — a "reachability"
          property. The <em>diameter</em> is the maximum number of flips needed to
          transform between any two tilings. High-degree nodes are tilings with many
          valid local rearrangements (structurally "flexible" regions).
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
      <span style={{ color: "#7f9ab5" }}>{label}</span>
      <span style={{ color: "#e2e8f0" }}>{value}</span>
    </div>
  );
}

// ── Canvas graph renderer ──────────────────────────────────────────────────────

interface GraphCanvasProps {
  result: NonNullable<FlipGraphState["result"]>;
  selectedNode: number | null;
  onSelectNode: (idx: number | null) => void;
  onViewTiling: (tiles: Tile[]) => void;
}

export function FlipGraphCanvas({ result, selectedNode, onSelectNode, onViewTiling: _onViewTiling }: GraphCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const { positions, edges, nodeCount, stats } = result;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !positions.length) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0a0f1e";
    ctx.fillRect(0, 0, W, H);

    // Scale positions to canvas
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of positions) {
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
    }
    const padX = 40, padY = 40;
    const scaleX = maxX > minX ? (W - 2 * padX) / (maxX - minX) : 1;
    const scaleY = maxY > minY ? (H - 2 * padY) / (maxY - minY) : 1;
    const sx = (x: number) => padX + (x - minX) * scaleX;
    const sy = (y: number) => padY + (y - minY) * scaleY;

    // Draw edges
    ctx.strokeStyle = "rgba(100,130,200,0.3)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < nodeCount; i++) {
      const pi = positions[i];
      for (const j of edges[i]) {
        if (j <= i) continue;
        const pj = positions[j];
        ctx.beginPath();
        ctx.moveTo(sx(pi.x), sy(pi.y));
        ctx.lineTo(sx(pj.x), sy(pj.y));
        ctx.stroke();
      }
    }

    // Compute degree for color mapping
    const maxDeg = stats.maxDegree || 1;

    // Draw nodes
    const r = Math.max(3, Math.min(7, 200 / Math.sqrt(nodeCount)));
    for (let i = 0; i < nodeCount; i++) {
      const p = positions[i];
      const deg = edges[i].length;
      const t = deg / maxDeg; // 0..1
      // Color: low-degree = cool blue, high-degree = warm orange/red
      const hue = Math.round(220 - t * 180); // 220 (blue) → 40 (orange)
      const sat = 60 + Math.round(t * 30);
      const lit = 45 + Math.round(t * 20);

      const isSelected = i === selectedNode;
      const isHovered = i === hover;

      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), r * (isSelected ? 2 : isHovered ? 1.5 : 1), 0, 2 * Math.PI);
      ctx.fillStyle = isSelected
        ? "#facc15"
        : isHovered
        ? "#ffffff"
        : `hsl(${hue}, ${sat}%, ${lit}%)`;
      ctx.fill();

      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? "#fef08a" : "#94a3b8";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Legend
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.font = "11px system-ui";
    ctx.fillText(`${nodeCount} tilings · ${stats.edgeCount} flips`, padX, H - 12);
  }, [positions, edges, nodeCount, selectedNode, hover, stats]);

  useEffect(() => { draw(); }, [draw]);

  function getNodeAt(cx: number, cy: number): number | null {
    const canvas = canvasRef.current;
    if (!canvas || !positions.length) return null;
    const W = canvas.width, H = canvas.height;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of positions) {
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
    }
    const padX = 40, padY = 40;
    const scaleX = maxX > minX ? (W - 2 * padX) / (maxX - minX) : 1;
    const scaleY = maxY > minY ? (H - 2 * padY) / (maxY - minY) : 1;
    const sx = (x: number) => padX + (x - minX) * scaleX;
    const sy = (y: number) => padY + (y - minY) * scaleY;
    const threshold = Math.max(6, Math.min(14, 200 / Math.sqrt(nodeCount)));
    for (let i = 0; i < nodeCount; i++) {
      const px = sx(positions[i].x), py = sy(positions[i].y);
      if (Math.hypot(cx - px, cy - py) <= threshold) return i;
    }
    return null;
  }

  function handleMouseMove(e: React.MouseEvent<HTMLCanvasElement>) {
    const rect = canvasRef.current!.getBoundingClientRect();
    const node = getNodeAt(e.clientX - rect.left, e.clientY - rect.top);
    setHover(node);
  }

  function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const rect = canvasRef.current!.getBoundingClientRect();
    const node = getNodeAt(e.clientX - rect.left, e.clientY - rect.top);
    onSelectNode(node);
  }

  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={600}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHover(null)}
      onClick={handleClick}
      style={{ width: "100%", height: "100%", cursor: hover !== null ? "pointer" : "default" }}
    />
  );
}
