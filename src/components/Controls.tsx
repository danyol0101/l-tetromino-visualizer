import { useState } from "react";
import type { TilingMode } from "../hooks/useTiling";
import type { VerifyResult } from "../algorithms/verify";

interface ControlsProps {
  onTile: (x: number, y: number, z: number, mode: TilingMode, animSpeed: number) => void;
  onStop: () => void;
  onShowAll: () => void;
  isAnimating: boolean;
  visibleCount: number;
  totalTiles: number;
  error: string | null;
  verifyResult: VerifyResult | null;
}

const PRESETS_NONDEFICIENT = [
  { label: "2×2×4", x: 2, y: 2, z: 4 },
  { label: "3×3×4", x: 3, y: 3, z: 4 },
  { label: "4×4×4", x: 4, y: 4, z: 4 },
  { label: "5×5×4", x: 5, y: 5, z: 4 },
  { label: "3×4×8", x: 3, y: 4, z: 8 },
];

const PRESETS_DEFICIENT = [
  { label: "3×3×3", x: 3, y: 3, z: 3 },
  { label: "5×5×5", x: 5, y: 5, z: 5 },
  { label: "7×5×3", x: 7, y: 5, z: 3 },
  { label: "5×5×9", x: 5, y: 5, z: 9 },
  { label: "9×9×9", x: 9, y: 9, z: 9 },
];

export function Controls({
  onTile, onStop, onShowAll,
  isAnimating, visibleCount, totalTiles,
  error, verifyResult,
}: ControlsProps) {
  const [x, setX] = useState(4);
  const [y, setY] = useState(4);
  const [z, setZ] = useState(4);
  const [mode, setMode] = useState<TilingMode>("non-deficient");
  const [animSpeed, setAnimSpeed] = useState(120);
  const [showVerify, setShowVerify] = useState(false);

  const presets = mode === "non-deficient" ? PRESETS_NONDEFICIENT : PRESETS_DEFICIENT;

  function applyPreset(px: number, py: number, pz: number) {
    setX(px); setY(py); setZ(pz);
  }

  return (
    <div style={styles.panel}>
      <div style={styles.title}>
        <span style={{ fontSize: 20, fontWeight: 700 }}>🧱 L-Tetromino Tiler</span>
        <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>
          Based on Bridges 2025 (Rose-Hulman UMJ)
        </div>
      </div>

      {/* Mode toggle */}
      <div style={styles.section}>
        <div style={styles.label}>Mode</div>
        <div style={styles.toggleRow}>
          <button
            style={{ ...styles.toggleBtn, ...(mode === "non-deficient" ? styles.toggleActive : {}) }}
            onClick={() => setMode("non-deficient")}
          >
            Full Tiling
          </button>
          <button
            style={{ ...styles.toggleBtn, ...(mode === "deficient" ? styles.toggleActive : {}) }}
            onClick={() => setMode("deficient")}
          >
            Deficient (−1 cube)
          </button>
        </div>
        <div style={styles.hint}>
          {mode === "non-deficient"
            ? "Theorem 2.6: z must be a multiple of 4, x,y ≥ 2"
            : "Corollary 3.6: volume ≡ 1 (mod 4), all sides ≥ 3"}
        </div>
      </div>

      {/* Presets */}
      <div style={styles.section}>
        <div style={styles.label}>Presets</div>
        <div style={styles.presetRow}>
          {presets.map(p => (
            <button
              key={p.label}
              style={styles.presetBtn}
              onClick={() => applyPreset(p.x, p.y, p.z)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dimensions */}
      <div style={styles.section}>
        <div style={styles.label}>Dimensions</div>
        {[["X", x, setX], ["Y", y, setY], ["Z", z, setZ]].map(([label, val, setter]) => (
          <div key={label as string} style={styles.dimRow}>
            <span style={styles.dimLabel}>{label as string}</span>
            <input
              type="number"
              min={1}
              max={40}
              value={val as number}
              onChange={e => (setter as (n: number) => void)(Math.max(1, parseInt(e.target.value) || 1))}
              style={styles.input}
            />
          </div>
        ))}
      </div>

      {/* Animation speed */}
      <div style={styles.section}>
        <div style={styles.label}>Animation Speed</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 11, color: "#aaa" }}>Fast</span>
          <input
            type="range"
            min={20}
            max={600}
            value={601 - animSpeed}
            onChange={e => setAnimSpeed(601 - parseInt(e.target.value))}
            style={{ flex: 1 }}
          />
          <span style={{ fontSize: 11, color: "#aaa" }}>Slow</span>
        </div>
      </div>

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
        <button
          style={{ ...styles.btn, ...styles.primaryBtn, flex: 1 }}
          onClick={() => onTile(x, y, z, mode, animSpeed)}
          disabled={isAnimating}
        >
          ▶ Tile!
        </button>
        {isAnimating ? (
          <button style={{ ...styles.btn, ...styles.secondaryBtn }} onClick={onStop}>■ Stop</button>
        ) : (
          totalTiles > 0 && (
            <button style={{ ...styles.btn, ...styles.secondaryBtn }} onClick={onShowAll}>⏭ All</button>
          )
        )}
      </div>

      {/* Progress */}
      {totalTiles > 0 && (
        <div style={styles.progress}>
          <div style={styles.progressBar}>
            <div
              style={{
                ...styles.progressFill,
                width: `${(visibleCount / totalTiles) * 100}%`,
              }}
            />
          </div>
          <div style={{ fontSize: 11, color: "#aaa", marginTop: 4 }}>
            {visibleCount} / {totalTiles} tiles placed
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div style={styles.error}>
          <strong>Invalid:</strong> {error}
        </div>
      )}

      {/* Verify result */}
      {verifyResult && (
        <div>
          <button
            style={styles.verifyToggle}
            onClick={() => setShowVerify(v => !v)}
          >
            {verifyResult.valid ? "✅ Verified correct" : "❌ Verification failed"} {showVerify ? "▲" : "▼"}
          </button>
          {showVerify && (
            <div style={styles.verifyBox}>
              <div>Tiles: {verifyResult.tileCount}</div>
              <div>Cells covered: {verifyResult.coveredCells} / {verifyResult.expectedCells}</div>
              {verifyResult.errors.map((e, i) => (
                <div key={i} style={{ color: "#ff6b6b", fontSize: 11 }}>• {e}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Paper info */}
      <div style={styles.footer}>
        <div style={{ fontWeight: 600, marginBottom: 4 }}>Paper Summary</div>
        <div>An <em>L-tetromino</em> is an L-shaped piece of 4 cubes.</div>
        <div style={{ marginTop: 4 }}><strong>Full:</strong> Any box with z divisible by 4 and x,y≥2 can be tiled.</div>
        <div style={{ marginTop: 4 }}><strong>Deficient:</strong> If volume≡1 (mod 4) and all sides≥3, one cube can be removed and the rest tiled.</div>
        <div style={{ marginTop: 4, color: "#f0a500" }}><strong>Open question:</strong> Can <em>any</em> cube (not just the one we pick) be the missing one?</div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    width: 280,
    background: "#16213e",
    color: "#e0e0e0",
    fontFamily: "'Segoe UI', system-ui, sans-serif",
    fontSize: 13,
    display: "flex",
    flexDirection: "column",
    gap: 12,
    padding: 16,
    overflowY: "auto",
    borderRight: "1px solid #2a2a4a",
  },
  title: {
    borderBottom: "1px solid #2a2a4a",
    paddingBottom: 12,
  },
  section: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: 600,
    textTransform: "uppercase",
    color: "#888",
    letterSpacing: 1,
  },
  hint: {
    fontSize: 11,
    color: "#666",
    fontStyle: "italic",
  },
  toggleRow: {
    display: "flex",
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    padding: "6px 4px",
    fontSize: 12,
    background: "#0f3460",
    border: "1px solid #2a2a4a",
    borderRadius: 4,
    color: "#aaa",
    cursor: "pointer",
  },
  toggleActive: {
    background: "#e94560",
    color: "#fff",
    border: "1px solid #e94560",
  },
  presetRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 4,
  },
  presetBtn: {
    padding: "4px 8px",
    fontSize: 11,
    background: "#0f3460",
    border: "1px solid #2a2a4a",
    borderRadius: 4,
    color: "#ccc",
    cursor: "pointer",
  },
  dimRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  dimLabel: {
    width: 16,
    fontWeight: 600,
    color: "#888",
  },
  input: {
    flex: 1,
    background: "#0f3460",
    border: "1px solid #2a2a4a",
    borderRadius: 4,
    color: "#fff",
    padding: "4px 8px",
    fontSize: 13,
  },
  btn: {
    padding: "8px 12px",
    fontSize: 13,
    borderRadius: 4,
    border: "none",
    cursor: "pointer",
    fontWeight: 600,
  },
  primaryBtn: {
    background: "#e94560",
    color: "#fff",
  },
  secondaryBtn: {
    background: "#0f3460",
    color: "#ccc",
  },
  progress: {
    marginTop: 4,
  },
  progressBar: {
    height: 4,
    background: "#0f3460",
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    background: "#e94560",
    transition: "width 0.1s ease",
  },
  error: {
    background: "#3d0000",
    border: "1px solid #800000",
    borderRadius: 4,
    padding: "8px 10px",
    color: "#ff9999",
    fontSize: 12,
  },
  verifyToggle: {
    width: "100%",
    padding: "6px 8px",
    fontSize: 12,
    background: "#0f3460",
    border: "1px solid #2a2a4a",
    borderRadius: 4,
    color: "#ccc",
    cursor: "pointer",
    textAlign: "left",
  },
  verifyBox: {
    background: "#0a0a20",
    borderRadius: 4,
    padding: "8px 10px",
    fontSize: 12,
    marginTop: 4,
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  footer: {
    marginTop: 8,
    borderTop: "1px solid #2a2a4a",
    paddingTop: 12,
    fontSize: 12,
    color: "#999",
    lineHeight: 1.5,
  },
};
