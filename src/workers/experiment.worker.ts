/**
 * Web Worker for running L-tetromino experiments off the main thread.
 *
 * Messages IN (from main thread):
 *   { type: "start", X, Y, Z, timeLimitPerCell }
 *   { type: "stop" }
 *
 * Messages OUT (to main thread):
 *   { type: "progress", done, total, lastCell, lastStatus }
 *   { type: "complete", result }
 *   { type: "stopped" }
 */

import { runExperiment } from "../algorithms/experiment";

let stopRequested = false;

self.onmessage = (e: MessageEvent) => {
  const msg = e.data;

  if (msg.type === "stop") {
    stopRequested = true;
    return;
  }

  if (msg.type === "start") {
    stopRequested = false;
    const { X, Y, Z, timeLimitPerCell } = msg;

    runExperiment(
      X, Y, Z,
      timeLimitPerCell,
      (progress) => {
        self.postMessage({ type: "progress", ...progress });
      },
      (result) => {
        self.postMessage({ type: "complete", result });
      },
      () => stopRequested
    );

    if (stopRequested) {
      self.postMessage({ type: "stopped" });
    }
  }
};
