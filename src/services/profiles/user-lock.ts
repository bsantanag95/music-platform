import { eq } from "drizzle-orm";
import type { db } from "@/db";
import { appUser } from "@/db/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Bloquea la fila de la persona hasta el fin de la transacción (openspec: fix-db-medium-priority, D3): serializa los
 * reemplazos de su perfil (destacados, enlaces). `FOR NO KEY UPDATE` no choca con las inserciones de otras tablas que
 * referencian a la persona (sus valoraciones, listas…), que solo toman `FOR KEY SHARE`.
 */
export async function lockUserRow(tx: Tx, userId: string): Promise<void> {
  await tx.select({ id: appUser.id }).from(appUser).where(eq(appUser.id, userId)).for("no key update");
}
