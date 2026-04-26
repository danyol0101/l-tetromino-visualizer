import { useState } from "react";
import type { ExperimentState } from "../hooks/useExperiment";
import type { CellStatus } from "../algorithms/experiment";
import type { Cell } from "../algorithms/types";

const STATUS_COLOR: Record<CellStatus, string> = {
  tileable:     "#22c55e",  // green
  "not-tileable": "#ef4444", // red
  timeout:      "#f59e0b",  // yellow
  pending:      "#374151",  // dark gray
};

const STATUS_LABEL: Record<CellStatus, string> = {
  tileable:     "✅ Tileable",
  "not-tileable": "❌ Not tileable",
  timeout:      "⏱ Timed out",
  pending:      "⬜ Pending",
};

const PRESETS = [
  { label: "3×5×3",  x: 3, y: 5, z: 3,  est: "~2s"   },
  { label: "5×5×5",  x: 5, y: 5, z: 5,  est: "~30s"  },
  { label: "7×5×3",  x: 7, y: 5, z: 3,  est: "~5s"   },
  { label: "7×7×5",  x: 7, y: 7, z: 5,  est: "~2min" },
];

interface ResearchPanelProps {
  expState: ExperimentState;
  onStart: (x: number, y: number, z: number, timeLimit: number) => void;
  onStop: () => void;
  onReset: () => void;
  onViewTiling: (dims: [number, number, number], missing: Cell) => void;
}

export function ResearchPanel({ expState, onStart, onStop, onReset, onViewTiling }: ResearchPanelProps) {
  const [x, setX] = useState(3);
  const [y, setY] = useState(5);
  const [z, setZ] = useState(3);
  const [timeLimit, setTimeLimit] = useState(3000);
  const [zSlice, setZSlice] = useState(0);
  const [hoveredCell, setHoveredCell] = useState<Cell | null>(null);

  const { running, done, total, result, error, liveStatuses, dimensions } = expState;
  const dims = dimensions ?? [x, y, z];
  const [DX, DY, DZ] = dims;

  const statuses = liveStatuses;
  const idx = (cx: number, cy: number, cz: number) => cx * DY * DZ + cy * DZ + cz;

  function getCellStatus(cx: number, cy: number, cz: number): CellStatus {
    if (!statuses) return "pending";
    return statuses[idx(cx, cy, cz)] ?? "pending";
  }

  function handleCellClick(cx: number, cy: number, cz: number) {
    const s = getCellStatus(cx, cy, cz);
    if (s === "tileable") {
      onViewTiling(dims as [number, number, number], [cx, cy, cz]);
    }
  }

  const vol = x * y * z;
  const volValid = vol % 4 === 1;
  const sizeOk = x >= 3 && y >= 3 && z >= 3;

  return (
    <div style={styles.panel}>
      <div style={styles.title}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>🔬 Research Explorer</span>
        <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>
          Open question: which cells can be the missing one?
        </div>
      </div>

      {/* Inputs */}
      {!running && !result && (
        <>
          <div style={styles.section}>
            <div style={styles.label}>Presets</div>
            <div style={styles.presetRow}>
              {PRESETS.map(p => (
                <button
                  key={p.label}
                  style={styles.presetBtn}
                  onClick={() => { setX(p.x); setY(p.y); setZ(p.z); }}
                  title={`Est. time: ${p.est}`}
                >
                  {p.label}
                  <span style={{ color: "#666", fontSize: 10, display: "block" }}>{p.est}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={styles.section}>
            <div style={styles.label}>Box Dimensions</div>
            {[["X", x, setX], ["Y", y, setY], ["Z", z, setZ]].map(([label, val, setter]) => (
              <div key={label as string} style={styles.dimRow}>
                <span style={styles.dimLabel}>{label as string}</span>
                <input
                  type="number"
                  min={1} max={15}
                  value={val as number}
                  onChange={e => (setter as (n: number) => void)(Math.max(1, parseInt(e.target.value) || 1))}
                  style={styles.input}
                />
              </div>
            ))}
            <div style={{
              fontSize: 11,
              color: volValid && sizeOk ? "#22c55e" : "#ef4444",
              marginTop: 4,
            }}>
              Volume: {vol} {volValid ? "≡ 1 (mod 4) ✓" : "≢ 1 (mod 4) ✗"}
              {!sizeOk && " · sides must be ≥ 3"}
            </div>
          </div>

          <div style={styles.section}>
            <div style={styles.label}>Time limit per cell</div>
            <select
              value={timeLimit}
              onChange={e => setTimeLimit(parseInt(e.target.value))}
              style={styles.select}
            >
              <option value={1000}>1 second (fast, may timeout)</option>
              <option value={3000}>3 seconds (recommended)</option>
              <option value={10000}>10 seconds (thorough)</option>
              <option value={30000}>30 seconds (very thorough)</option>
            </select>
          </div>

          <button
            style={{
              ...styles.btn,
              ...styles.primaryBtn,
              opacity: (volValid && sizeOk) ? 1 : 0.4,
            }}
            disabled={!volValid || !sizeOk}
            onClick={() => onStart(x, y, z, timeLimit)}
          >
            ▶ Run Experiment ({x * y * z} cells)
          </button>

          {error && <div style={styles.error}>{error}</div>}

          <div style={styles.explainer}>
            <strong>What this does:</strong> For each cell in the box, runs a backtracking solver to test whether removing that cell leaves a region tileable by L-tetrominoes. Results show which removal positions work — directly testing the paper's open question.
          </div>
        </>
      )}

      {/* Progress */}
      {running && (
        <div style={styles.section}>
          <div style={styles.label}>Running... {done}/{total} cells tested</div>
          <div style={styles.progressBar}>
            <div style={{ ...styles.progressFill, width: `${total > 0 ? (done/total)*100 : 0}%` }} />
          </div>
          <div style={{ fontSize: 11, color: "#aaa", marginTop: 4 }}>
            {expState.lastCell && (
              <>Last: [{expState.lastCell.join(",")}] → <span style={{ color: STATUS_COLOR[expState.lastStatus ?? "pending"] }}>{STATUS_LABEL[expState.lastStatus ?? "pending"]}</span></>
            )}
          </div>
          <button style={{ ...styles.btn, ...styles.secondaryBtn, marginTop: 8 }} onClick={onStop}>
            ■ Stop
          </button>
        </div>
      )}

      {/* Heatmap */}
      {statuses && (
        <>
          {/* Z-slice selector */}
          <div style={styles.section}>
            <div style={styles.label}>Z-layer view (z = {Math.min(zSlice, DZ - 1)})</div>
            <input
              type="range"
              min={0}
              max={DZ - 1}
              value={Math.min(zSlice, DZ - 1)}
              onChange={e => setZSlice(parseInt(e.target.value))}
              style={{ width: "100%" }}
            />
          </div>

          {/* 2D heatmap grid */}
          <div style={styles.section}>
            <div style={styles.label}>
              Heatmap at z={Math.min(zSlice, DZ-1)} (click 🟢 to view tiling)
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {/* Y axis (top = high y) */}
              {Array.from({ length: DY }, (_, yi) => DY - 1 - yi).map(cy => (
                <div key={cy} style={{ display: "flex", gap: 2, alignItems: "center" }}>
                  <span style={{ fontSize: 10, color: "#555", width: 14, textAlign: "right" }}>{cy}</span>
                  {Array.from({ length: DX }, (_, cx) => {
                    const cz = Math.min(zSlice, DZ - 1);
                    const s = getCellStatus(cx, cy, cz);
                    const isHovered = hoveredCell && hoveredCell[0] === cx && hoveredCell[1] === cy && hoveredCell[2] === cz;
                    return (
                      <div
                        key={cx}
                        style={{
                          width: Math.min(32, 180 / DX),
                          height: Math.min(32, 180 / DX),
                          background: STATUS_COLOR[s],
                          borderRadius: 3,
                          cursor: s === "tileable" ? "pointer" : "default",
                          border: isHovered ? "2px solid white" : "2px solid transparent",
                          boxSizing: "border-box",
                          transition: "transform 0.1s",
                          transform: isHovered ? "scale(1.15)" : "scale(1)",
                        }}
                        title={`[${cx},${cy},${cz}] → ${STATUS_LABEL[s]}`}
                        onClick={() => handleCellClick(cx, cy, cz)}
                        onMouseEnter={() => setHoveredCell([cx, cy, cz])}
                        onMouseLeave={() => setHoveredCell(null)}
                      />
                    );
                  })}
                </div>
              ))}
              {/* X axis label */}
              <div style={{ display: "flex", gap: 2, paddingLeft: 16 }}>
                {Array.from({ length: DX }, (_, i) => (
                  <div key={i} style={{ width: Math.min(32, 180/DX), fontSize: 10, color: "#555", textAlign: "center" }}>
                    {i}
                  </div>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
              {(["tileable", "not-tileable", "timeout", "pending"] as CellStatus[]).map(s => (
                <div key={s} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10 }}>
                  <div style={{ width: 10, height: 10, background: STATUS_COLOR[s], borderRadius: 2 }} />
                  <span style={{ color: "#aaa" }}>{s}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Stats */}
          {result && result.stats && (
            <div style={styles.section}>
              <div style={styles.label}>Results</div>
              <div style={styles.statsBox}>
                <div>✅ Tileable: <strong style={{ color: "#22c55e" }}>{result.stats.tileableCells}</strong> / {result.stats.totalCells}</div>
                <div>❌ Not tileable: <strong style={{ color: "#ef4444" }}>{result.stats.notTileableCells}</strong></div>
                {result.stats.timedOutCells > 0 && (
                  <div>⏱ Timed out: <strong style={{ color: "#f59e0b" }}>{result.stats.timedOutCells}</strong></div>
                )}
                <div style={{ marginTop: 8, fontWeight: 600 }}>By position type:</div>
                {(["corner", "edge", "face", "interior"] as const).map(pt => {
                  const d = result.stats.byPositionType[pt];
                  if (d.total === 0) return null;
                  return (
                    <div key={pt} style={{ fontSize: 11 }}>
                      {pt}: {d.tileable}/{d.total} tileable
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Observations */}
          {result?.stats?.observations && (
            <div style={styles.section}>
              <div style={styles.label}>Pattern Observations</div>
              <div style={styles.obsBox}>
                {result.stats.observations.map((obs, i) => (
                  <div key={i} style={{ marginBottom: 6, fontSize: 12 }}>{obs}</div>
                ))}
              </div>
            </div>
          )}

          {!running && (
            <button style={{ ...styles.btn, ...styles.secondaryBtn }} onClick={onReset}>
              ↩ New Experiment
            </button>
          )}
        </>
      )}

      {hoveredCell && dimensions && (
        <div style={styles.cellInfo}>
          Cell [{hoveredCell.join(",")}]: {STATUS_LABEL[getCellStatus(...hoveredCell)]}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    width: 280,
    background: "#0f172a",
    color: "#e0e0e0",
    fontFamily: "'Segoe UI', system-ui, sans-serif",
    fontSize: 13,
    display: "flex",
    flexDirection: "column",
    gap: 12,
    padding: 16,
    overflowY: "auto",
    borderRight: "1px solid #1e293b",
  },
  title: {
    borderBottom: "1px solid #1e293b",
    paddingBottom: 12,
  },
  section: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", color: "#64748b", letterSpacing: 1 },
  presetRow: { display: "flex", flexWrap: "wrap", gap: 4 },
  presetBtn: {
    padding: "4px 8px",
    fontSize: 11,
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 4,
    color: "#94a3b8",
    cursor: "pointer",
    textAlign: "center",
  },
  dimRow: { display: "flex", alignItems: "center", gap: 8 },
  dimLabel: { width: 16, fontWeight: 600, color: "#64748b" },
  input: {
    flex: 1,
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 4,
    color: "#fff",
    padding: "4px 8px",
    fontSize: 13,
  },
  select: {
    width: "100%",
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 4,
    color: "#fff",
    padding: "4px 8px",
    fontSize: 12,
  },
  btn: {
    width: "100%",
    padding: "8px 12px",
    fontSize: 13,
    borderRadius: 4,
    border: "none",
    cursor: "pointer",
    fontWeight: 600,
  },
  primaryBtn: { background: "#6366f1", color: "#fff" },
  secondaryBtn: { background: "#1e293b", color: "#94a3b8" },
  error: {
    background: "#1c0a0a",
    border: "1px solid #7f1d1d",
    borderRadius: 4,
    padding: "8px 10px",
    color: "#fca5a5",
    fontSize: 12,
  },
  explainer: {
    fontSize: 11,
    color: "#64748b",
    lineHeight: 1.6,
    borderTop: "1px solid #1e293b",
    paddingTop: 8,
  },
  progressBar: { height: 4, background: "#1e293b", borderRadius: 2, overflow: "hidden" },
  progressFill: { height: "100%", background: "#6366f1", transition: "width 0.15s ease" },
  statsBox: {
    background: "#0a0f1e",
    borderRadius: 4,
    padding: "10px 12px",
    fontSize: 12,
    lineHeight: 1.8,
  },
  obsBox: {
    background: "#0a0f1e",
    borderRadius: 4,
    padding: "10px 12px",
    lineHeight: 1.6,
    color: "#94a3b8",
  },
  cellInfo: {
    position: "sticky",
    bottom: 0,
    background: "#1e293b",
    borderRadius: 4,
    padding: "6px 10px",
    fontSize: 11,
    color: "#94a3b8",
  },
};
