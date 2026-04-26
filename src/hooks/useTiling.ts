import { useState, useCallback, useRef } from "react";
import type { Tile, Cell } from "../algorithms/types";
import { tileNonDeficient, validateNonDeficient } from "../algorithms/tiling";
import { tileDeficient, validateDeficient } from "../algorithms/deficient-tiling";
import { verifyTiling } from "../algorithms/verify";
import type { VerifyResult } from "../algorithms/verify";

export type TilingMode = "non-deficient" | "deficient";

export interface TilingState {
  allTiles: Tile[];
  visibleCount: number; // how many tiles are currently shown (for animation)
  missingCell: Cell | null;
  dimensions: [number, number, number];
  isAnimating: boolean;
  error: string | null;
  verifyResult: VerifyResult | null;
  mode: TilingMode;
}

const INITIAL_STATE: TilingState = {
  allTiles: [],
  visibleCount: 0,
  missingCell: null,
  dimensions: [4, 4, 4],
  isAnimating: false,
  error: null,
  verifyResult: null,
  mode: "non-deficient",
};

export function useTiling() {
  const [state, setState] = useState<TilingState>(INITIAL_STATE);
  const animTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopAnimation = useCallback(() => {
    if (animTimerRef.current !== null) {
      clearInterval(animTimerRef.current);
      animTimerRef.current = null;
    }
    setState(s => ({ ...s, isAnimating: false }));
  }, []);

  const showAll = useCallback(() => {
    stopAnimation();
    setState(s => ({ ...s, visibleCount: s.allTiles.length, isAnimating: false }));
  }, [stopAnimation]);

  const computeTiling = useCallback(
    (x: number, y: number, z: number, mode: TilingMode, animSpeed: number) => {
      stopAnimation();

      // Validate
      let error: string | null = null;
      if (mode === "non-deficient") {
        error = validateNonDeficient(x, y, z);
      } else {
        error = validateDeficient(x, y, z);
      }

      if (error) {
        setState(s => ({ ...s, error, allTiles: [], visibleCount: 0, missingCell: null, mode }));
        return;
      }

      // Compute
      let allTiles: Tile[] = [];
      let missingCell: Cell | null = null;
      try {
        if (mode === "non-deficient") {
          allTiles = tileNonDeficient(x, y, z);
        } else {
          const result = tileDeficient(x, y, z);
          allTiles = result.tiles;
          missingCell = result.missing;
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        setState(s => ({ ...s, error: msg, allTiles: [], visibleCount: 0, missingCell: null, mode }));
        return;
      }

      // Verify
      const verifyResult = verifyTiling(allTiles, [x, y, z], missingCell);

      setState({
        allTiles,
        visibleCount: 0,
        missingCell,
        dimensions: [x, y, z],
        isAnimating: true,
        error: null,
        verifyResult,
        mode,
      });

      // Animate tiles appearing one by one
      let shown = 0;
      animTimerRef.current = setInterval(() => {
        shown += 1;
        setState(s => ({ ...s, visibleCount: shown }));
        if (shown >= allTiles.length) {
          clearInterval(animTimerRef.current!);
          animTimerRef.current = null;
          setState(s => ({ ...s, isAnimating: false }));
        }
      }, animSpeed);
    },
    [stopAnimation]
  );

  return { state, computeTiling, stopAnimation, showAll };
}
