import { lt, lte } from "drizzle-orm";
import { db } from "@/db";
import { emailChangeToken, emailVerificationToken, passwordResetToken, session, usernameAlias } from "@/db/schema";
import { pruneAllNotifications } from "@/services/notifications/read";
import { pruneShareEvents } from "@/services/share/events";
import { pruneSecurityEvents } from "@/services/auth/security-events";

// Job de mantenimiento (openspec: fix-db-medium-priority): las retenciones que no dependen de que alguien abra una
// pantalla. Cada paso borra lo vencido a `now` y devuelve cuántas filas borró; correrlo otra vez no borra nada más.

export interface MaintenanceReport {
  sessions: number;
  passwordResetTokens: number;
  emailVerificationTokens: number;
  emailChangeTokens: number;
  usernameAliases: number;
  notifications: number;
  shareEvents: number;
  securityEvents: number;
}

export async function runMaintenance(now = new Date()): Promise<MaintenanceReport> {
  const deleted = async (query: Promise<{ id: string }[]>) => (await query).length;
  return {
    sessions: await deleted(db.delete(session).where(lt(session.expiresAt, now)).returning({ id: session.id })),
    passwordResetTokens: await deleted(
      db.delete(passwordResetToken).where(lt(passwordResetToken.expiresAt, now)).returning({ id: passwordResetToken.id }),
    ),
    emailVerificationTokens: await deleted(
      db
        .delete(emailVerificationToken)
        .where(lt(emailVerificationToken.expiresAt, now))
        .returning({ id: emailVerificationToken.id }),
    ),
    emailChangeTokens: await deleted(
      db.delete(emailChangeToken).where(lt(emailChangeToken.expiresAt, now)).returning({ id: emailChangeToken.id }),
    ),
    // Un alias vencido ya no reserva nada ni redirige (`username.ts` lo ignora); hoy solo se borraba al volver a renombrarse.
    usernameAliases: await deleted(db.delete(usernameAlias).where(lte(usernameAlias.expiresAt, now)).returning({ id: usernameAlias.id })),
    notifications: await pruneAllNotifications(now),
    shareEvents: await pruneShareEvents(now),
    // Eventos de seguridad: 90 días (IP y dispositivo son datos personales; docs/06-operations/security.md).
    securityEvents: await pruneSecurityEvents(now),
  };
}
