// La cuenta curadora (`@exploracion`) es la dueña de los torneos oficiales (openspec: add-official-tournaments). Un torneo es oficial
// si su cuadro de origen es de esta cuenta; no hay un campo aparte.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appUser } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { CURATOR_USERNAME } from "@/services/discovery/constants";

/** El id de la cuenta curadora; `null` si todavía no existe. */
export async function findCuratorAccountId(): Promise<string | null> {
  const [row] = await db.select({ id: appUser.id }).from(appUser).where(eq(appUser.username, CURATOR_USERNAME)).limit(1);
  return row?.id ?? null;
}

export async function requireCuratorAccountId(): Promise<string> {
  const id = await findCuratorAccountId();
  if (!id) throw new ApiError("INTERNAL_ERROR", 500, "La cuenta curadora no existe");
  return id;
}

/** Si el cuadro de este dueño es un torneo oficial. */
export async function isCuratorAccount(ownerId: string): Promise<boolean> {
  return (await findCuratorAccountId()) === ownerId;
}
