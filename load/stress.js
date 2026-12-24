// Estrés: escalones de 25 usuarios virtuales cada 3 min hasta 200, para ver qué se agota primero.
// Escenario de k6 (change add-load-tests, ADR 0095). Se lanza con `pnpm run load -- stress`; el recorrido vive en lib/journey.js.

import { baselineThresholds, journey, perGroupTrends, SUMMARY_TREND_STATS } from "./lib/journey.js";

const env = (name, fallback) => __ENV[name] || fallback;

export const options = {
  scenarios: {
    stress: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: Array.from({ length: Number(env("LOAD_STEPS", "8")) }, (_, i) => [
        { duration: "30s", target: (i + 1) * Number(env("LOAD_STEP_VUS", "25")) },
        { duration: env("LOAD_STEP_DURATION", "2m30s"), target: (i + 1) * Number(env("LOAD_STEP_VUS", "25")) },
      ]).flat().concat([{ duration: "1m", target: 0 }]),
      gracefulRampDown: "30s",
    },
  },
  thresholds: Object.assign(baselineThresholds(0.99), perGroupTrends()),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default journey;
