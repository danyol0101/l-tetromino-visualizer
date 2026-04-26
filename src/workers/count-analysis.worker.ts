/**
 * Web Worker for count-analysis experiments.
 * Messages in:
 *   { type: "start", X, Y, Z, timeLimitPerCell }
 *   { type: "stop" }
 * Messages out:
 *   { type: "progress", done, total, lastCell, lastCount, lastStatus }
 *   { type: "complete", result }
 *   { type: "stopped" }
 */

import { runCountAnalysis } from "../algorithms/count-analysis";
import type { CountProgress, CountAnalysisResult } from "../algorithms/count-analysis";

let stopped = false;

self.onmessage = (e: MessageEvent) => {
  const msg = e.data;

  if (msg.type === "stop") {
    stopped = true;
    return;
  }

  if (msg.type === "start") {
    stopped = false;
    const { X, Y, Z, timeLimitPerCell } = msg;

    runCountAnalysis(
      X, Y, Z,
      timeLimitPerCell,
      (progress: CountProgress) => {
        self.postMessage({ type: "progress", ...progress });
      },
      (result: CountAnalysisResult) => {
        self.postMessage({ type: "complete", result });
      },
      () => stopped,
    );

    if (stopped) {
      self.postMessage({ type: "stopped" });
    }
  }
};
