import { useState, useCallback, useRef } from "react";
import type { ExperimentResult, CellStatus, ExperimentProgress } from "../algorithms/experiment";
import { validateExperiment } from "../algorithms/experiment";
import type { Cell } from "../algorithms/types";

export interface ExperimentState {
  running: boolean;
  done: number;
  total: number;
  result: ExperimentResult | null;
  error: string | null;
  lastCell: Cell | null;
  lastStatus: CellStatus | null;
  /** Live statuses during run (updated incrementally) */
  liveStatuses: CellStatus[] | null;
  dimensions: [number, number, number] | null;
}

export function useExperiment() {
  const [state, setState] = useState<ExperimentState>({
    running: false,
    done: 0,
    total: 0,
    result: null,
    error: null,
    lastCell: null,
    lastStatus: null,
    liveStatuses: null,
    dimensions: null,
  });

  const workerRef = useRef<Worker | null>(null);

  const start = useCallback((X: number, Y: number, Z: number, timeLimitPerCell = 3000) => {
    const err = validateExperiment(X, Y, Z);
    if (err) {
      setState(s => ({ ...s, error: err, running: false }));
      return;
    }

    // Stop any existing worker
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }

    const total = X * Y * Z;
    const liveStatuses: CellStatus[] = new Array(total).fill("pending");

    setState({
      running: true,
      done: 0,
      total,
      result: null,
      error: null,
      lastCell: null,
      lastStatus: null,
      liveStatuses: [...liveStatuses],
      dimensions: [X, Y, Z],
    });

    const worker = new Worker(
      new URL("../workers/experiment.worker.ts", import.meta.url),
      { type: "module" }
    );
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent) => {
      const msg = e.data;

      if (msg.type === "progress") {
        const { done, total: t, lastCell, lastStatus } = msg as ExperimentProgress & { done: number; total: number };
        const idx = lastCell[0] * Y * Z + lastCell[1] * Z + lastCell[2];
        liveStatuses[idx] = lastStatus;
        setState(s => ({
          ...s,
          done,
          total: t,
          lastCell,
          lastStatus,
          liveStatuses: [...liveStatuses],
        }));
      }

      if (msg.type === "complete") {
        workerRef.current = null;
        setState(s => ({
          ...s,
          running: false,
          result: msg.result,
          liveStatuses: msg.result.statuses,
        }));
        worker.terminate();
      }

      if (msg.type === "stopped") {
        workerRef.current = null;
        setState(s => ({ ...s, running: false }));
        worker.terminate();
      }
    };

    worker.onerror = (e) => {
      setState(s => ({ ...s, running: false, error: `Worker error: ${e.message}` }));
      worker.terminate();
      workerRef.current = null;
    };

    worker.postMessage({ type: "start", X, Y, Z, timeLimitPerCell });
  }, []);

  const stop = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.postMessage({ type: "stop" });
    }
  }, []);

  const reset = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    setState({
      running: false,
      done: 0,
      total: 0,
      result: null,
      error: null,
      lastCell: null,
      lastStatus: null,
      liveStatuses: null,
      dimensions: null,
    });
  }, []);

  return { state, start, stop, reset };
}
