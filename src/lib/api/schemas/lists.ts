// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { LIST_THEMES } from "@/services/lists/types";
import { DiaryAudienceSchema } from "./common";
import { FavoriteTargetInfoSchema } from "./favorites";

// ============================================================
// Listas (Fase 5, add-favorites-and-lists)
// ============================================================

export const ListEntityTypeSchema = z.enum(["artist", "release-group", "recording"]);
export type ListEntityType = z.infer<typeof ListEntityTypeSchema>;

export const ListTargetSchema = z.object({
  type: ListEntityTypeSchema,
  id: z.uuid(),
});
export type ListTarget = z.infer<typeof ListTargetSchema>;

// Tema y "sobre qué" de una lista (openspec: add-list-themes-phase1). Vocabulario cerrado en LIST_THEMES.
export const ListThemeSchema = z.enum(LIST_THEMES);
export type ListTheme = z.infer<typeof ListThemeSchema>;

export const ListSubjectSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("artist"), id: z.uuid(), name: z.string() }),
  z.object({
    type: z.literal("genre"),
    id: z.uuid(),
    slug: z.string(),
    name: z.string(),
    nameEs: z.string().nullable(),
  }),
]);
export type ListSubject = z.infer<typeof ListSubjectSchema>;

export const UserListSummarySchema = z.object({
  id: z.uuid(),
  entityType: ListEntityTypeSchema,
  title: z.string(),
  description: z.string().nullable(),
  audience: DiaryAudienceSchema,
  theme: ListThemeSchema.nullable(),
  subject: ListSubjectSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  pinned: z.boolean(),
  saved: z.boolean().optional(),
  following: z.boolean().optional(),
});
export type UserListSummary = z.infer<typeof UserListSummarySchema>;

export const ListSortSchema = z.enum(["recent", "alpha"]);
export type ListSort = z.infer<typeof ListSortSchema>;

export const UserListItemSchema = z.object({
  id: z.uuid(),
  position: z.number().int(),
  target: FavoriteTargetInfoSchema,
});
export type UserListItem = z.infer<typeof UserListItemSchema>;

export const UserListDetailSchema = UserListSummarySchema.extend({
  items: z.array(UserListItemSchema),
});
export type UserListDetail = z.infer<typeof UserListDetailSchema>;

// Un "sobre" es un artista o un género, nunca los dos con valor.
const subjectFields = {
  subjectArtistId: z.uuid().nullable().optional(),
  subjectGenreId: z.uuid().nullable().optional(),
};
const singleSubject = (value: { subjectArtistId?: string | null; subjectGenreId?: string | null }) =>
  !(value.subjectArtistId && value.subjectGenreId);

export const CreateListRequestSchema = z
  .object({
    entityType: ListEntityTypeSchema,
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
    // Obligatorio al crear (openspec: add-list-themes-phase1).
    theme: ListThemeSchema,
    ...subjectFields,
  })
  .refine(singleSubject, { message: "Una lista trata sobre un artista o un género, no ambos" });
export type CreateListRequest = z.infer<typeof CreateListRequestSchema>;

export const UpdateListRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
    // Se puede cambiar, nunca volver a null (openspec: add-list-themes-phase1).
    theme: ListThemeSchema.optional(),
    ...subjectFields,
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "Debe indicarse al menos un campo a modificar",
  })
  .refine(singleSubject, { message: "Una lista trata sobre un artista o un género, no ambos" });
export type UpdateListRequest = z.infer<typeof UpdateListRequestSchema>;

export const AddListItemRequestSchema = z.object({
  target: ListTargetSchema,
});
export type AddListItemRequest = z.infer<typeof AddListItemRequestSchema>;

export const ReorderListItemsRequestSchema = z.object({
  itemIds: z.array(z.uuid()).min(1),
});
export type ReorderListItemsRequest = z.infer<typeof ReorderListItemsRequestSchema>;

export const CreateEditorialDraftRequestSchema = z.object({
  entityType: ListEntityTypeSchema,
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).nullable().optional(),
});
export type CreateEditorialDraftRequest = z.infer<typeof CreateEditorialDraftRequestSchema>;

export const UpdateEditorialDraftRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "No hay campos para actualizar",
  });
export type UpdateEditorialDraftRequest = z.infer<typeof UpdateEditorialDraftRequestSchema>;

export const ListMutationResponseSchema = z.object({ list: UserListDetailSchema });
export type ListMutationResponse = z.infer<typeof ListMutationResponseSchema>;

export const ListsListResponseSchema = z.object({
  lists: z.array(UserListSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type ListsListResponse = z.infer<typeof ListsListResponseSchema>;

// Cuántas listas hay de cada tipo, contadas sin filtros (openspec: redesign-me-lists-toolbar, D1).
export const ListTypeCountsSchema = z.object({
  artist: z.number().int(),
  "release-group": z.number().int(),
  recording: z.number().int(),
});
export type ListTypeCounts = z.infer<typeof ListTypeCountsSchema>;

// Listas propias (`/me/lists`): la página, más las cifras por tipo para los segmentos y el total de la pestaña.
export const MyListsResponseSchema = ListsListResponseSchema.extend({
  counts: ListTypeCountsSchema,
  /** Listas propias sin tema, para el aviso de clasificación (openspec: add-list-themes-phase1). */
  unthemedCount: z.number().int(),
});
export type MyListsResponse = z.infer<typeof MyListsResponseSchema>;

// Listado de las listas visibles de un perfil: además de la página trae el
// total real bajo los mismos filtros (el estante del perfil muestra solo las
// primeras y necesita saber cuántas quedan).
export const UserListsResponseSchema = ListsListResponseSchema.extend({
  totalCount: z.number().int(),
});
export type UserListsResponse = z.infer<typeof UserListsResponseSchema>;

// --- Guardar / seguir listas ajenas (rework-lists-section) ---

export const ListOwnerSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
});

export const SaveListRequestSchema = z.object({
  listId: z.uuid(),
  following: z.boolean().optional(),
});
export type SaveListRequest = z.infer<typeof SaveListRequestSchema>;

export const SavedListSummarySchema = z.object({
  id: z.uuid(),
  entityType: ListEntityTypeSchema,
  title: z.string(),
  description: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  owner: ListOwnerSchema,
  following: z.boolean(),
  // Tracking de progreso propio (openspec: add-camino), solo relevante para
  // listas de álbumes (`entityType = 'release-group'`) — ver capability
  // `list-saves`, Requirement "Trackear el progreso propio sobre una lista
  // ajena".
  tracking: z.boolean(),
  unavailable: z.boolean(),
  // Plantilla y período si la lista es una colección generada (openspec: localize-collection-titles): con ellos
  // el cliente muestra el título del idioma y enlaza a la ruta de colecciones.
  generated: z.object({ templateKey: z.string(), periodKey: z.string() }).nullable().optional(),
});
export type SavedListSummary = z.infer<typeof SavedListSummarySchema>;

export const SavedListMutationResponseSchema = z.object({ list: SavedListSummarySchema });
export type SavedListMutationResponse = z.infer<typeof SavedListMutationResponseSchema>;

export const SavedListsResponseSchema = z.object({
  lists: z.array(SavedListSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  counts: ListTypeCountsSchema,
});
export type SavedListsResponse = z.infer<typeof SavedListsResponseSchema>;

export const DiscoverListSummarySchema = z.object({
  id: z.uuid(),
  entityType: ListEntityTypeSchema,
  title: z.string(),
  description: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  owner: ListOwnerSchema,
  theme: ListThemeSchema.nullable(),
  subject: ListSubjectSchema.nullable(),
  isOfficial: z.boolean(),
  saved: z.boolean(),
  following: z.boolean(),
  /** El lector es el dueño de esta lista. Siempre `false` en /lists (que ya
   * excluye las listas propias del lector); relevante en "Mostrar en listas",
   * donde sí pueden aparecer, para ocultar la acción Guardar sobre ellas. */
  isOwn: z.boolean(),
  /** Conteo agregado de guardados. Presente en la sección "Populares" de /lists. */
  saveCount: z.number().int().optional(),
  // Plantilla y período si la lista es una colección generada (openspec: redesign-lists-page, D2): la tarjeta enlaza a la
  // ruta de colecciones y muestra el título del idioma, igual que una lista guardada.
  generated: z.object({ templateKey: z.string(), periodKey: z.string() }).nullable().optional(),
  /** Primeros nombres de la lista; solo en "Destacadas" (portada de una destacada única, redesign-lists-page D7). */
  previewNames: z.array(z.string()).optional(),
});
export type DiscoverListSummary = z.infer<typeof DiscoverListSummarySchema>;

export const DiscoverListsResponseSchema = z.object({
  lists: z.array(DiscoverListSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type DiscoverListsResponse = z.infer<typeof DiscoverListsResponseSchema>;

/** Sección "Destacadas" de /lists: rail acotado, sin paginación. */
export const FeaturedListsResponseSchema = z.object({
  lists: z.array(DiscoverListSummarySchema),
});
export type FeaturedListsResponse = z.infer<typeof FeaturedListsResponseSchema>;
