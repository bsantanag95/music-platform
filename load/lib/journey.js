// Recorrido común de las pruebas de carga (change add-load-tests, ADR 0095). Lo comparten los cinco escenarios; cada uno solo
// cambia el perfil de usuarios virtuales. JavaScript plano para k6: solo módulos de k6, nada de npm ni del código de la app.
//
// Sin sesión (~80 % de los usuarios virtuales): Inicio, Explorar, búsqueda y sugerencias, artista, disco, canción, torneo,
// imagen para compartir. Con sesión (~20 %): además entra una vez, valora, añade a su lista y mira la actividad.

import http from "k6/http";
import exec from "k6/execution";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";
import { SharedArray } from "k6/data";

export const BASE_URL = (__ENV.LOAD_BASE_URL || "http://127.0.0.1:3190").replace(/\/$/, "");
const TARGETS_PATH = __ENV.LOAD_TARGETS || "../.data/targets.json";
const SIGNED_IN_SHARE = Number(__ENV.LOAD_SIGNED_IN_SHARE || "0.2");
const THINK_MIN = Number(__ENV.LOAD_THINK_MIN || "1");
const THINK_MAX = Number(__ENV.LOAD_THINK_MAX || "5");

// `targets.json` lo escribe la siembra (scripts/load/seed.ts). SharedArray lo carga una vez para todos los usuarios virtuales.
const targets = new SharedArray("targets", () => [JSON.parse(open(TARGETS_PATH))])[0];

/** Respuestas 429 de los límites de entrada: se cuentan aparte, no son errores del servidor. */
export const rateLimited = new Counter("rate_limited");

// 404 (un id que la siembra no tenga), 409 (el disco ya estaba en la lista) y 429 (límite) son respuestas esperadas: no
// cuentan en `http_req_failed`, que así mide solo 5xx y errores de red.
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 399 }, 404, 409, 429));

const SESSION_COOKIES = ["__Host-music_session", "music_session"];

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function think() {
  sleep(THINK_MIN + Math.random() * (THINK_MAX - THINK_MIN));
}

/**
 * IP de este usuario virtual, estable durante la corrida: `10.<a>.<b>.<c>`. El servidor confía en un proxy
 * (`AUTH_TRUSTED_PROXY=1`) y toma el último valor de X-Forwarded-For, así los límites por IP trabajan como en producción.
 */
function clientIp() {
  const n = exec.vu.idInTest;
  return `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
}

function signedInVu() {
  // Uno de cada 1/SIGNED_IN_SHARE usuarios virtuales tiene cuenta, según su número: el reparto es fijo durante la corrida.
  // Empieza por el 2 (2, 7, 12… con el 20 %): así el humo, con dos usuarios virtuales, recorre las dos ramas.
  if (SIGNED_IN_SHARE <= 0) return false;
  const every = Math.max(1, Math.round(1 / SIGNED_IN_SHARE));
  return exec.vu.idInTest % every === 2 % every;
}

// Estado por usuario virtual (cada uno corre en su propio entorno de JS).
const state = { cookie: null, userIndex: -1 };

function headers(extra) {
  const out = { "X-Forwarded-For": clientIp(), "Accept-Language": "es" };
  if (state.cookie) out.Cookie = state.cookie;
  return Object.assign(out, extra || {});
}

function get(path, group, expectations) {
  // Se siguen las redirecciones (artista, disco y canción van a su URL canónica con el nombre), como un navegador.
  const res = http.get(`${BASE_URL}${path}`, { headers: headers(), tags: { group } });
  record(res, group, expectations);
  return res;
}

function send(method, path, body, group, expectations) {
  const res = http.request(method, `${BASE_URL}${path}`, JSON.stringify(body), {
    headers: headers({ "Content-Type": "application/json" }),
    tags: { group },
  });
  record(res, group, expectations);
  return res;
}

/** Checks de contenido por grupo; una 429 solo se cuenta. */
function record(res, group, expectations) {
  if (res.status === 429) {
    rateLimited.add(1, { group });
    return;
  }
  const checks = {};
  checks[`${group}: estado esperado`] = (r) => (expectations.status || [200]).includes(r.status);
  if (expectations.contains) checks[`${group}: contenido`] = (r) => typeof r.body === "string" && r.body.includes(expectations.contains);
  if (expectations.contentType) checks[`${group}: tipo`] = (r) => (r.headers["Content-Type"] || "").startsWith(expectations.contentType);
  check(res, checks, { group });
}

function login() {
  // Cada usuario virtual con cuenta usa una persona sintética distinta (si hay más usuarios virtuales que personas, se repiten).
  state.userIndex = (exec.vu.idInTest - 1) % targets.usernames.length;
  state.cookie = null;
  const res = send("POST", "/api/auth/login", { identifier: targets.usernames[state.userIndex], password: targets.password }, "login", { status: [200] });
  if (res.status !== 200) return false;
  // La cookie de sesión va con `Secure` (`__Host-`) y el servidor de la prueba habla http: se manda a mano en vez de
  // depender del cookie jar, que no la reenviaría.
  const parts = [];
  for (const name of SESSION_COOKIES) {
    const cookie = res.cookies[name];
    if (cookie && cookie.length > 0) parts.push(`${name}=${cookie[0].value}`);
  }
  state.cookie = parts.length > 0 ? parts.join("; ") : null;
  return state.cookie !== null;
}

function browseAnonymous() {
  const term = pick(targets.searchTerms);
  get("/es", "home", { contains: "<html" });
  think();
  get("/es/explore", "explore", { contains: "<html" });
  think();
  get(`/api/search/suggest?type=artist&q=${encodeURIComponent(term.slice(0, 3))}`, "suggest", { contains: "suggestions" });
  get(`/api/search/suggest?type=album&q=${encodeURIComponent(term.slice(0, 2))}`, "suggest", { contains: "suggestions" });
  get(`/es/search?q=${encodeURIComponent(term)}&type=artist`, "search", { contains: "<html" });
  think();
  get(`/es/artist/${pick(targets.artistIds)}`, "artist", { contains: "<html" });
  think();
  const releaseGroupId = pick(targets.releaseGroupIds);
  get(`/es/album/${releaseGroupId}`, "album", { contains: "<html" });
  think();
  get(`/es/song/${pick(targets.recordingIds)}`, "song", { contains: "<html" });
  think();
  if (targets.tournamentIds.length > 0) {
    get(`/es/tournaments/${pick(targets.tournamentIds)}`, "tournament", { contains: "<html" });
    think();
  }
  // Imagen para compartir: el render más caro en CPU. Uno de cada cuatro recorridos (el primero incluido, así el humo la
  // prueba), como quien comparte de verdad.
  if (exec.vu.iterationInScenario % 4 === 0) get(`/api/share/image/album/${releaseGroupId}`, "share-image", { contentType: "image/" });
}

function actSignedIn() {
  if (!state.cookie && !login()) {
    think();
    return;
  }
  const releaseGroupId = pick(targets.releaseGroupIds);
  get(`/es/album/${releaseGroupId}`, "album", { contains: "<html" });
  think();
  const rated = send("PUT", `/api/catalog/release-group/${releaseGroupId}/ratings`, { stars: (1 + Math.floor(Math.random() * 10)) / 2 }, "rate", {
    status: [200, 201],
  });
  // La sesión pudo vencer o revocarse: se vuelve a entrar en el próximo recorrido.
  if (rated.status === 401) state.cookie = null;
  think();
  send("POST", `/api/me/lists/${targets.listIds[state.userIndex]}/items`, { target: { type: "release-group", id: pick(targets.releaseGroupIds) } }, "list-add", {
    status: [200, 201, 409],
  });
  think();
  get("/es/activity", "activity", { contains: "<html" });
  think();
}

export function journey() {
  if (signedInVu()) actSignedIn();
  else browseAnonymous();
}

/** Umbrales de errores (D7), comunes a todos los escenarios; los de tiempo están en `timedGroupThresholds`. `checkRate` es la proporción mínima de checks bien. */
export function baselineThresholds(checkRate) {
  return {
    http_req_failed: ["rate==0"],
    checks: [`rate>=${checkRate}`],
  };
}

export const SUMMARY_TREND_STATS = ["avg", "p(50)", "p(90)", "p(95)", "p(99)", "max"];

const GROUPS = ["home", "explore", "suggest", "search", "artist", "album", "song", "tournament", "share-image", "login", "rate", "list-add", "activity"];

/**
 * Umbrales vacíos por grupo: k6 solo resume por etiqueta las métricas que tienen un umbral, así el resumen trae los
 * percentiles de cada grupo sin fallar por ellos (`max>=0` siempre se cumple).
 *
 * Dos medidas por grupo: `http_req_duration` hasta el último byte y `http_req_waiting` hasta el primero. En una página que
 * transmite por partes (la búsqueda muestra lo local y luego completa con MusicBrainz) el primer byte ya trae lo que la
 * persona ve; el último, cuándo termina de llegar todo.
 */
export function perGroupTrends() {
  const out = {};
  for (const group of GROUPS) {
    out[`http_req_duration{group:${group}}`] = ["max>=0"];
    out[`http_req_waiting{group:${group}}`] = ["max>=0"];
  }
  return out;
}

/**
 * Umbrales de tiempo por grupo, fijados por el dueño el 2026-12-25 con la línea base de pool 20 y `soak`
 * (docs/06-operations/load-testing.md, «Umbrales»). Cada uno es el peor p95 medido con casi el doble de margen. Solo los usan
 * `load` y `soak`, los perfiles en que se midieron: `stress` y `spike` saturan a propósito y `smoke` mide el arranque en frío.
 * `login` no tiene: con todos los usuarios virtuales entrando a la vez mide una ráfaga de hashes, no el régimen.
 *
 * Valen para la máquina de referencia. En otra (el runner del workflow) se calibra primero con `LOAD_TIME_THRESHOLDS=off`,
 * que deja solo los percentiles registrados.
 */
const TIME_THRESHOLDS = {
  "http_req_duration{group:home}": ["p(95)<800"],
  "http_req_duration{group:explore}": ["p(95)<800"],
  "http_req_duration{group:album}": ["p(95)<400"],
  "http_req_duration{group:song}": ["p(95)<400"],
  "http_req_duration{group:artist}": ["p(95)<400"],
  "http_req_duration{group:tournament}": ["p(95)<400"],
  "http_req_duration{group:activity}": ["p(95)<400"],
  "http_req_duration{group:share-image}": ["p(95)<400"],
  "http_req_duration{group:rate}": ["p(95)<400"],
  "http_req_duration{group:list-add}": ["p(95)<400"],
  "http_req_duration{group:suggest}": ["p(95)<200"],
  // La búsqueda se mide por el primer byte, que ya trae lo local (lo que la persona ve). La respuesta completa espera la cola
  // de MusicBrainz: su umbral solo vigila que el tope de 4 s del ADR 0096 siga funcionando.
  "http_req_waiting{group:search}": ["p(95)<300"],
  "http_req_duration{group:search}": ["p(99)<6000"],
};

/** Percentiles por grupo más los umbrales de tiempo, salvo con `LOAD_TIME_THRESHOLDS=off`. */
export function timedGroupThresholds() {
  const out = perGroupTrends();
  if (__ENV.LOAD_TIME_THRESHOLDS === "off") return out;
  return Object.assign(out, TIME_THRESHOLDS);
}
