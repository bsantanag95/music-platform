// Resistencia: 20 usuarios virtuales durante 60 min, para ver si algo crece sin parar (memoria, conexiones, colas).
// Escenario de k6 (change add-load-tests, ADR 0095). Se lanza con `pnpm run load -- soak`; el recorrido vive en lib/journey.js.

import { baselineThresholds, journey, SUMMARY_TREND_STATS, timedGroupThresholds } from "./lib/journey.js";

const env = (name, fallback) => __ENV[name] || fallback;

export const options = {
  scenarios: {
    soak: { executor: "constant-vus", vus: Number(env("LOAD_VUS", "20")), duration: env("LOAD_DURATION", "60m") },
  },
  thresholds: Object.assign(baselineThresholds(0.99), timedGroupThresholds()),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default journey;
