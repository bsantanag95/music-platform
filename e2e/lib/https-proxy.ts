// HTTPS local para los dispositivos con WebKit. El build de producción manda `upgrade-insecure-requests` y cookies `Secure`: Chrome
// exceptúa `localhost`, WebKit no, y por http la página queda sin estilos, sin JavaScript y sin sesión. En vez de relajar esas
// cabeceras para los tests, se sirve la app por HTTPS, como en producción, con un certificado de un día que se crea en cada corrida.
//
//   node --import tsx e2e/lib/https-proxy.ts <puerto https> <puerto de la app>

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Windows no trae openssl en el PATH, pero sí Git. */
function opensslPath(): string {
  const fromGit = "C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe";
  return process.platform === "win32" && existsSync(fromGit) ? fromGit : "openssl";
}

function certificate(): { key: Buffer; cert: Buffer } {
  const dir = mkdtempSync(join(tmpdir(), "e2e-tls-"));
  const key = join(dir, "key.pem");
  const cert = join(dir, "cert.pem");
  try {
    const subject = ["-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost"];
    execFileSync(opensslPath(), ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-keyout", key, "-out", cert, ...subject], { stdio: "pipe" });
    return { key: readFileSync(key), cert: readFileSync(cert) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const [httpsPort, appPort] = process.argv.slice(2).map(Number);
if (!httpsPort || !appPort) throw new Error("Uso: https-proxy.ts <puerto https> <puerto de la app>");

createServer(certificate(), (incoming, outgoing) => {
  // `Host` llega tal cual: la comprobación de mismo origen de la app lo compara con `Origin`.
  const headers = { ...incoming.headers, "x-forwarded-proto": "https" };
  const upstream = request({ host: "localhost", port: appPort, path: incoming.url, method: incoming.method, headers }, (response) => {
    outgoing.writeHead(response.statusCode ?? 502, response.rawHeaders);
    response.pipe(outgoing);
  });
  upstream.on("error", () => (outgoing.headersSent ? outgoing.destroy() : outgoing.writeHead(502).end()));
  // Si el navegador abandona la petición, no dejarla viva en la app.
  outgoing.on("close", () => upstream.destroy());
  incoming.pipe(upstream);
}).listen(httpsPort);
