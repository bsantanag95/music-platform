// Humo: dos usuarios virtuales durante un minuto. Cada paso del recorrido corre al menos una vez; va antes que cualquier otro.
// Escenario de k6 (change add-load-tests, ADR 0095). Se lanza con `pnpm run load -- smoke`; el recorrido vive en lib/journey.js.

import { baselineThresholds, journey, perGroupTrends, SUMMARY_TREND_STATS } from "./lib/journey.js";

const env = (name, fallback) => __ENV[name] || fallback;

export const options = {
  scenarios: {
    smoke: { executor: "constant-vus", vus: Number(env("LOAD_VUS", "2")), duration: env("LOAD_DURATION", "1m") },
  },
  thresholds: Object.assign(baselineThresholds(1), perGroupTrends()),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default journey;
