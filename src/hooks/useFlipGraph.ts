/**
 * React hook for managing the flip-graph computation.
 */

import { useCallback, useRef, useState } from "react";
import type { FlipGraphResult, FlipGraphProgress } from "../algorithms/flip-graph";
import type { Cell } from "../algorithms/types";

export interface FlipGraphState {
  phase: "idle" | "enumerating" | "building-edges" | "layout" | "done" | "stopped";
  dimensions: [number, number, number] | null;
  missing: Cell | null;
  tilingsDone: number;
  edgesDone: number;
  edgesTotal: number;
  layoutIteration: number;
  result: FlipGraphResult | null;
  /** Index of the node currently highlighted (clicked) in the graph */
  selectedNode: number | null;
  error: string | null;
}

const INITIAL: FlipGraphState = {
  phase: "idle",
  dimensions: null,
  missing: null,
  tilingsDone: 0,
  edgesDone: 0,
  edgesTotal: 0,
  layoutIteration: 0,
  result: null,
  selectedNode: null,
  error: null,
};

export function useFlipGraph() {
  const [state, setState] = useState<FlipGraphState>(INITIAL);
  const workerRef = useRef<Worker | null>(null);

  const start = useCallback(
    (X: number, Y: number, Z: number, missing: Cell, maxTilings = 2000) => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }

      setState({
        ...INITIAL,
        phase: "enumerating",
        dimensions: [X, Y, Z],
        missing,
      });

      const worker = new Worker(
        new URL("../workers/flip-graph.worker.ts", import.meta.url),
        { type: "module" }
      );
      workerRef.current = worker;

      worker.onmessage = (e: MessageEvent) => {
        const msg = e.data;

        if (msg.type === "progress") {
          const p = msg as FlipGraphProgress & { type: string };
          setState((prev) => ({
            ...prev,
            phase: p.phase,
            tilingsDone: p.tilingsDone ?? prev.tilingsDone,
            edgesDone: p.edgesDone ?? prev.edgesDone,
            edgesTotal: p.edgesTotal ?? prev.edgesTotal,
            layoutIteration: p.layoutIteration ?? prev.layoutIteration,
          }));
        } else if (msg.type === "complete") {
          const result = msg.result as FlipGraphResult;
          setState((prev) => ({
            ...prev,
            phase: "done",
            tilingsDone: result.nodeCount,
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

      worker.postMessage({ type: "start", X, Y, Z, missing, maxTilings });
    },
    []
  );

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

  const selectNode = useCallback((idx: number | null) => {
    setState((prev) => ({ ...prev, selectedNode: idx }));
  }, []);

  return { state, start, stop, reset, selectNode };
}
