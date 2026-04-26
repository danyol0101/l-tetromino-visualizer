/**
 * Web Worker for flip-graph analysis.
 * Messages in:
 *   { type: "start", X, Y, Z, missing, maxTilings }
 *   { type: "stop" }
 * Messages out:
 *   { type: "progress", phase, ... }
 *   { type: "complete", result }
 *   { type: "stopped" }
 */

import { runFlipGraph } from "../algorithms/flip-graph";
import type { FlipGraphProgress, FlipGraphResult } from "../algorithms/flip-graph";
import type { Cell } from "../algorithms/types";

let stopped = false;

self.onmessage = (e: MessageEvent) => {
  const msg = e.data;

  if (msg.type === "stop") {
    stopped = true;
    return;
  }

  if (msg.type === "start") {
    stopped = false;
    const { X, Y, Z, missing, maxTilings } = msg as {
      X: number; Y: number; Z: number; missing: Cell; maxTilings: number;
    };

    runFlipGraph(
      X, Y, Z, missing,
      maxTilings,
      (progress: FlipGraphProgress) => {
        self.postMessage({ type: "progress", ...progress });
      },
      (result: FlipGraphResult) => {
        self.postMessage({ type: "complete", result });
      },
      () => stopped,
    );

    if (stopped) {
      self.postMessage({ type: "stopped" });
    }
  }
};
