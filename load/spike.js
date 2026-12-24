// Pico: de 5 a 150 usuarios virtuales en 10 s, 2 min arriba y vuelta a 5, para ver si se recupera.
// Escenario de k6 (change add-load-tests, ADR 0095). Se lanza con `pnpm run load -- spike`; el recorrido vive en lib/journey.js.

import { baselineThresholds, journey, perGroupTrends, SUMMARY_TREND_STATS } from "./lib/journey.js";

const env = (name, fallback) => __ENV[name] || fallback;

export const options = {
  scenarios: {
    spike: {
      executor: "ramping-vus",
      startVUs: 5,
      stages: [
        { duration: "1m", target: 5 },
        { duration: "10s", target: Number(env("LOAD_VUS", "150")) },
        { duration: "2m", target: Number(env("LOAD_VUS", "150")) },
        { duration: "10s", target: 5 },
        { duration: "2m", target: 5 },
      ],
      gracefulRampDown: "30s",
    },
  },
  thresholds: Object.assign(baselineThresholds(0.99), perGroupTrends()),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default journey;
