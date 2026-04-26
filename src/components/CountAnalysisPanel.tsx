/**
 * Count Analysis Panel — sidebar UI for the "Counts" tab.
 *
 * Shows:
 *  - Dimension inputs + presets
 *  - Run / Stop / Reset controls
 *  - Live progress bar
 *  - Summary statistics after completion
 *  - Symmetry verification results
 */

import { useState } from "react";
import type { CountAnalysisState } from "../hooks/useCountAnalysis";
import { validateCountAnalysis } from "../algorithms/count-analysis";

interface Props {
  countState: CountAnalysisState;
  onStart: (X: number, Y: number, Z: number, timeLimitPerCell: number) => void;
  onStop: () => void;
  onReset: () => void;
}

const PRESETS: [number, number, number][] = [
  [3, 5, 3],
  [3, 3, 5],
  [5, 3, 3],
  [5, 5, 5],
];

const TIME_OPTS = [
  { label: "10 s/cell", ms: 10000 },
  { label: "30 s/cell", ms: 30000 },
  { label: "60 s/cell", ms: 60000 },
];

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

function DimInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: 14, color: "#7f9ab5" }}>{label}</span>
      <input
        type="number"
        min={3} max={9} step={2}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value) || 3)}
        style={{
          width: 48, padding: "3px 6px", background: "#0f1629", border: "1px solid #2a3a55",
          borderRadius: 4, color: "#c8d6e5", fontSize: 12,
        }}
      />
    </div>
  );
}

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

export function CountAnalysisPanel({ countState, onStart, onStop, onReset }: Props) {
  const [X, setX] = useState(3);
  const [Y, setY] = useState(5);
  const [Z, setZ] = useState(3);
  const [timeLimit, setTimeLimit] = useState(30000);

  const err = validateCountAnalysis(X, Y, Z);
  const isRunning = countState.phase === "running";
  const isDone = countState.phase === "done" || countState.phase === "stopped";

  function applyPreset([px, py, pz]: [number, number, number]) {
    setX(px); setY(py); setZ(pz);
  }

  return (
    <div style={PANEL}>
      {/* Header */}
      <div style={{ fontWeight: 700, fontSize: 13, color: "#e2e8f0" }}>
        #️⃣ Tiling Count Analysis
      </div>
      <div style={{ color: "#7f9ab5", fontSize: 11, lineHeight: 1.5 }}>
        For each cell, count <em>how many</em> distinct tilings exist when that
        cell is missing. Only even-parity cells are tested (odd-parity cells are
        provably impossible by the checkerboard theorem).
      </div>

      {/* Dimensions */}
      <div style={SECTION}>
        <div style={LABEL}>Box dimensions</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <DimInput label="X" value={X} onChange={setX} />
          <DimInput label="Y" value={Y} onChange={setY} />
          <DimInput label="Z" value={Z} onChange={setZ} />
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
          {PRESETS.map(([px, py, pz]) => (
            <button
              key={`${px}×${py}×${pz}`}
              onClick={() => applyPreset([px, py, pz])}
              style={{
                padding: "3px 8px", background: "#1a2a3e", border: "1px solid #2a3a55",
                borderRadius: 4, color: "#94a8be", fontSize: 11, cursor: "pointer",
              }}
            >
              {px}×{py}×{pz}
            </button>
          ))}
        </div>
        {err && <div style={{ color: "#f87171", marginTop: 6, fontSize: 11 }}>{err}</div>}
      </div>

      {/* Time limit */}
      <div style={SECTION}>
        <div style={LABEL}>Time limit per cell</div>
        <div style={{ display: "flex", gap: 6 }}>
          {TIME_OPTS.map((o) => (
            <button
              key={o.ms}
              onClick={() => setTimeLimit(o.ms)}
              style={{
                padding: "3px 8px",
                background: timeLimit === o.ms ? "#1e40af" : "#1a2a3e",
                border: "1px solid #2a3a55", borderRadius: 4,
                color: timeLimit === o.ms ? "#bfdbfe" : "#94a8be",
                fontSize: 11, cursor: "pointer",
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div style={{ color: "#5a7a9a", fontSize: 10, marginTop: 4 }}>
          Large boxes (5×5×5) may have millions of tilings — set a generous limit.
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: "flex", gap: 8 }}>
        {!isRunning && (
          <Btn onClick={() => onStart(X, Y, Z, timeLimit)} disabled={!!err} color="#16a34a">
            ▶ Run
          </Btn>
        )}
        {isRunning && (
          <Btn onClick={onStop} color="#dc2626">
            ■ Stop
          </Btn>
        )}
        {(isRunning || isDone) && (
          <Btn onClick={onReset} color="#374151">
            ↺ Reset
          </Btn>
        )}
      </div>

      {/* Progress */}
      {isRunning && countState.progress && (
        <div style={SECTION}>
          <div style={{ marginBottom: 6, color: "#94a8be" }}>
            Testing even-parity cells… {countState.progress.done} / {countState.progress.total}
          </div>
          <div style={{ background: "#0f1629", borderRadius: 3, height: 8, overflow: "hidden" }}>
            <div
              style={{
                height: "100%",
                background: "linear-gradient(90deg, #3b82f6, #8b5cf6)",
                width: countState.progress.total > 0
                  ? `${(100 * countState.progress.done / countState.progress.total).toFixed(1)}%`
                  : "0%",
                transition: "width 0.3s",
              }}
            />
          </div>
        </div>
      )}

      {/* Results */}
      {isDone && countState.result && (
        <Results result={countState.result} />
      )}

      {countState.error && (
        <div style={{ color: "#f87171", fontSize: 11, padding: "6px 8px", background: "#1a1a1a", borderRadius: 4 }}>
          Error: {countState.error}
        </div>
      )}
    </div>
  );
}

function Results({ result }: { result: NonNullable<CountAnalysisState["result"]> }) {
  const s = result.stats;
  const [X, Y, Z] = result.dimensions;

  return (
    <>
      <div style={{ ...SECTION, gap: 6, display: "flex", flexDirection: "column" }}>
        <div style={{ fontWeight: 700, color: "#e2e8f0", marginBottom: 4 }}>
          Results — {X}×{Y}×{Z}
        </div>

        <StatRow label="Even-parity cells tested" value={s.testedCells} />
        <StatRow label="Odd-parity cells (skipped)" value={s.skippedCells} sub="impossible by theorem" />
        <StatRow label="Tileable positions" value={`${s.tileableCells} / ${s.testedCells}`}
          sub={`${s.testedCells > 0 ? Math.round(100 * s.tileableCells / s.testedCells) : 0}%`} />
        <StatRow label="Non-tileable positions" value={s.notTileableCells} />
        <StatRow label="Max tilings (any cell)" value={s.maxCount.toLocaleString()} />
        <StatRow label="Min tilings (tileable cells)" value={s.minCountPositive.toLocaleString()} />
        <StatRow label="Total tilings (all cells)" value={s.totalTilings.toLocaleString()} />
      </div>

      {/* Per position type */}
      <div style={SECTION}>
        <div style={{ fontWeight: 600, color: "#e2e8f0", marginBottom: 6 }}>By position type</div>
        {(["corner", "edge", "face", "interior"] as const).map((pt) => {
          const b = s.byPositionType[pt];
          if (b.total === 0) return null;
          return (
            <div key={pt} style={{ marginBottom: 5 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ textTransform: "capitalize", color: "#94a8be" }}>{pt}</span>
                <span style={{ color: "#c8d6e5" }}>{b.tileable}/{b.total} tileable</span>
              </div>
              {b.tileable > 0 && (
                <div style={{ color: "#5a7a9a", fontSize: 10, marginTop: 1 }}>
                  max {b.maxCount.toLocaleString()} · avg {Math.round(b.avgCount).toLocaleString()}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Symmetry */}
      <div style={SECTION}>
        <div style={{ fontWeight: 600, color: "#e2e8f0", marginBottom: 6 }}>Symmetry of counts</div>
        {s.symmetricPositions.map((c) => (
          <div key={c.description} style={{ display: "flex", alignItems: "flex-start", gap: 6, marginBottom: 4 }}>
            <span style={{ fontSize: 13, flexShrink: 0 }}>{c.holds ? "✅" : "❌"}</span>
            <span style={{ color: c.holds ? "#86efac" : "#fca5a5", fontSize: 11 }}>{c.description}</span>
          </div>
        ))}
      </div>

      {/* Insight */}
      <div style={{ ...SECTION, background: "#0d1f3a", borderLeft: "3px solid #3b82f6" }}>
        <div style={{ color: "#93c5fd", fontSize: 11, lineHeight: 1.6 }}>
          <strong>What this tells us:</strong> Positions with higher tiling counts are
          "more central" to the tiling structure — they can be removed while still
          leaving the most rearrangement options. Equal counts across symmetric positions
          confirms the box's geometric symmetry is reflected in its combinatorial structure.
        </div>
      </div>
    </>
  );
}

function StatRow({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
      <span style={{ color: "#7f9ab5", flex: 1 }}>{label}</span>
      <span style={{ color: "#e2e8f0", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
        {value}
        {sub && <span style={{ color: "#5a7a9a", fontSize: 10, marginLeft: 4 }}>({sub})</span>}
      </span>
    </div>
  );
}
