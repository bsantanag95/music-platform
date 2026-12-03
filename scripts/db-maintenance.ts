import { runMaintenance, type MaintenanceReport } from "@/services/maintenance";

/**
 * Job de mantenimiento para ejecutar periódicamente fuera del tráfico web (openspec: fix-db-medium-priority): sesiones y
 * tokens vencidos, alias de usuario vencidos, notificaciones fuera de su retención en todas las bandejas y registros de
 * compartir de más de 12 meses. Correrlo varias veces no tiene efecto adicional. Ver docs/06-operations/maintenance.md.
 *
 * Uso: pnpm run db:maintenance
 */

const LABELS: Record<keyof MaintenanceReport, string> = {
  sessions: "sesiones vencidas",
  passwordResetTokens: "tokens de contraseña vencidos",
  emailVerificationTokens: "tokens de verificación de email vencidos",
  emailChangeTokens: "tokens de cambio de email vencidos",
  usernameAliases: "alias de usuario vencidos",
  notifications: "notificaciones fuera de su retención",
  shareEvents: "registros de compartir de más de 12 meses",
  securityEvents: "eventos de seguridad de más de 90 días",
};

async function main(): Promise<void> {
  const report = await runMaintenance();
  console.log("Mantenimiento completado. Filas borradas:");
  for (const key of Object.keys(LABELS) as (keyof MaintenanceReport)[]) {
    console.log(`  ${String(report[key]).padStart(6)}  ${LABELS[key]}`);
  }
}

main()
  .catch((error) => {
    console.error("El mantenimiento falló:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    process.exit();
  });
