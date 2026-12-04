// Hijo del chequeo de apagado en Windows (`scripts/check-graceful-shutdown.ts`): Windows no entrega SIGTERM a los
// manejadores de Node (mata el proceso), así que se arranca el mismo servidor que `next start` (`startServer`) y la
// señal se emite dentro del proceso cuando el padre lo pide por IPC. En Linux el chequeo usa `next start` y kill real.
import nextStartServer from "next/dist/server/lib/start-server.js";

const { startServer } = nextStartServer;

startServer({ dir: process.cwd(), isDev: false, hostname: "127.0.0.1", port: Number(process.env.PORT) }).catch((error) => {
  console.error(error);
  process.exit(1);
});

process.on("message", (message) => {
  if (message === "SIGTERM") process.emit("SIGTERM", "SIGTERM");
});
