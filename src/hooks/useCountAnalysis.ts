/**
 * React hook for managing the count-analysis experiment.
 * Spins up/tears down the Web Worker and keeps UI state in sync.
 */

import { useCallback, useRef, useState } from "react";
import type { CountAnalysisResult, CountStatus, CountProgress } from "../algorithms/count-analysis";
import type { Cell } from "../algorithms/types";

export interface CountAnalysisState {
  phase: "idle" | "running" | "done" | "stopped";
  dimensions: [number, number, number] | null;
  liveStatuses: CountStatus[] | null;
  progress: { done: number; total: number } | null;
  result: CountAnalysisResult | null;
  error: string | null;
}

const INITIAL: CountAnalysisState = {
  phase: "idle",
  dimensions: null,
  liveStatuses: null,
  progress: null,
  result: null,
  error: null,
};

export function useCountAnalysis() {
  const [state, setState] = useState<CountAnalysisState>(INITIAL);
  const workerRef = useRef<Worker | null>(null);

  const start = useCallback((X: number, Y: number, Z: number, timeLimitPerCell = 30000) => {
    // Tear down any previous worker
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }

    const total = X * Y * Z;
    const initialStatuses: CountStatus[] = new Array(total).fill({ kind: "pending" });

    setState({
      phase: "running",
      dimensions: [X, Y, Z],
      liveStatuses: initialStatuses,
      progress: { done: 0, total: 0 },
      result: null,
      error: null,
    });

    const worker = new Worker(
      new URL("../workers/count-analysis.worker.ts", import.meta.url),
      { type: "module" }
    );
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent) => {
      const msg = e.data;

      if (msg.type === "progress") {
        const { done, total: progressTotal, lastCell, lastStatus } = msg as CountProgress & { type: string };

        setState((prev) => {
          if (!prev.liveStatuses || !prev.dimensions) return prev;
          const [, Y2, Z2] = prev.dimensions;
          const [lx, ly, lz] = lastCell as Cell;
          const idx = lx * Y2 * Z2 + ly * Z2 + lz;

          const next = prev.liveStatuses.slice();
          next[idx] = lastStatus;

          return {
            ...prev,
            liveStatuses: next,
            progress: { done, total: progressTotal },
          };
        });
      } else if (msg.type === "complete") {
        const result = msg.result as CountAnalysisResult;
        setState((prev) => ({
          ...prev,
          phase: "done",
          liveStatuses: result.statuses,
          progress: { done: result.stats.testedCells, total: result.stats.testedCells },
          result,
        }));
        worker.terminate();
        workerRef.current = null;
      } else if (msg.type === "stopped") {
        setState((prev) => ({ ...prev, phase: "stopped" }));
        worker.terminate();
        workerRef.current = null;
      }
    };

    worker.onerror = (err) => {
      setState((prev) => ({ ...prev, phase: "idle", error: err.message }));
      worker.terminate();
      workerRef.current = null;
    };

    worker.postMessage({ type: "start", X, Y, Z, timeLimitPerCell });
  }, []);

  const stop = useCallback(() => {
    workerRef.current?.postMessage({ type: "stop" });
  }, []);

  const reset = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    setState(INITIAL);
  }, []);

  return { state, start, stop, reset };
}
