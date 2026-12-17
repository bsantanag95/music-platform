// Esquemas de los enlaces «Escuchar» (openspec: add-tournament-listen-links, ADR 0091). Espejo de docs/04-api/contracts.md.

import { z } from "zod";
import { DUEL_ENTITY_TYPES } from "@/lib/duels";
import { LISTEN_CONTAINERS, LISTEN_INPUT_MAX, LISTEN_PROVIDERS } from "@/lib/listen-links";

export const ListenLinkSchema = z.object({ id: z.uuid(), provider: z.enum(LISTEN_PROVIDERS), url: z.string() });
export type ListenLink = z.infer<typeof ListenLinkSchema>;

export const ListenLinksQuerySchema = z.object({ container: z.enum(LISTEN_CONTAINERS), id: z.uuid() });

export const ListenLinkItemSchema = z.object({
  targetId: z.uuid(),
  name: z.string(),
  artistName: z.string().nullable(),
  // `hidden`: lo retiró moderación; nadie lo ve y su creador puede poner otro.
  link: ListenLinkSchema.extend({ hidden: z.boolean() }).nullable(),
});
export type ListenLinkItem = z.infer<typeof ListenLinkItemSchema>;

export const ListenLinksResponseSchema = z.object({ entityType: z.enum(DUEL_ENTITY_TYPES), items: z.array(ListenLinkItemSchema) });
export type ListenLinksResponse = z.infer<typeof ListenLinksResponseSchema>;

export const SetListenLinkRequestSchema = z.object({
  container: z.enum(LISTEN_CONTAINERS),
  id: z.uuid(),
  targetId: z.uuid(),
  // `null` lo quita.
  url: z.string().trim().min(1).max(LISTEN_INPUT_MAX).nullable(),
});
export type SetListenLinkRequest = z.infer<typeof SetListenLinkRequestSchema>;
export const SetListenLinkResponseSchema = z.object({ item: ListenLinkItemSchema });
export type SetListenLinkResponse = z.infer<typeof SetListenLinkResponseSchema>;
