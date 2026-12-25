// Carga sostenida: sube a 30 usuarios virtuales en 2 min, se mantiene 10 min y baja en 1 min.
// Escenario de k6 (change add-load-tests, ADR 0095). Se lanza con `pnpm run load -- load`; el recorrido vive en lib/journey.js.

import { baselineThresholds, journey, SUMMARY_TREND_STATS, timedGroupThresholds } from "./lib/journey.js";

const env = (name, fallback) => __ENV[name] || fallback;

export const options = {
  scenarios: {
    load: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "2m", target: Number(env("LOAD_VUS", "30")) },
        { duration: env("LOAD_DURATION", "10m"), target: Number(env("LOAD_VUS", "30")) },
        { duration: "1m", target: 0 },
      ],
      gracefulRampDown: "30s",
    },
  },
  thresholds: Object.assign(baselineThresholds(0.99), timedGroupThresholds()),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default journey;
