// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/services/auth/account-rules";
import { routing } from "@/i18n/routing";
import { isSingleLine, LISTENING_FORMATS, MUSIC_IDENTITY_LIMITS, PROMPT_KEYS, SELF_ROLES } from "@/lib/music-identity";
import { GENRE_SLUG_PATTERN } from "@/services/genres/slug";

// --- Cuenta y seguridad (change rework-account-settings, Fase 1) ---

// Sesión propia listada en Ajustes. Sin token ni hash; `deviceLabel` nulo se
// muestra como "Dispositivo desconocido".
export const SessionSummarySchema = z.object({
  id: z.uuid(),
  deviceLabel: z.string().nullable(),
  createdAt: z.string(),
  lastSeenAt: z.string().nullable(),
  current: z.boolean(),
});
export type SessionSummaryDto = z.infer<typeof SessionSummarySchema>;

export const SessionsResponseSchema = z.object({ sessions: z.array(SessionSummarySchema) });
export type SessionsResponse = z.infer<typeof SessionsResponseSchema>;

export const SessionIdParamSchema = z.uuid();

// Cambio de usuario (spec account-username). El formato lo valida el servicio
// con las mismas reglas del registro; el esquema solo acota el tamaño.
export const ChangeUsernameRequestSchema = z.object({ username: z.string().trim().min(1).max(64) });
export type ChangeUsernameRequest = z.infer<typeof ChangeUsernameRequestSchema>;

export const ChangeUsernameResponseSchema = z.object({
  username: z.string(),
  // Cuándo se puede volver a cambiar (ISO).
  nextChangeAt: z.string(),
});
export type ChangeUsernameResponse = z.infer<typeof ChangeUsernameResponseSchema>;

export const UsernameAvailabilityResponseSchema = z.object({
  valid: z.boolean(),
  available: z.boolean(),
  reason: z.enum(["too_short", "too_long", "invalid_chars", "current", "taken"]).nullable(),
});
export type UsernameAvailabilityResponse = z.infer<typeof UsernameAvailabilityResponseSchema>;

// Cambio de email (spec account-credentials): la contraseña es obligatoria en
// cuentas con contraseña (el servidor decide); en cuentas de Google no se envía.
export const RequestEmailChangeRequestSchema = z.object({
  newEmail: z.email().max(320),
  password: z.string().min(1).max(PASSWORD_MAX).optional(),
  locale: z.string().trim().max(10).optional(),
});
export type RequestEmailChangeRequest = z.infer<typeof RequestEmailChangeRequestSchema>;

export const PendingEmailChangeResponseSchema = z.object({
  pending: z.object({ newEmail: z.string(), expiresAt: z.string() }).nullable(),
});
export type PendingEmailChangeResponse = z.infer<typeof PendingEmailChangeResponseSchema>;

export const ConfirmEmailChangeRequestSchema = z.object({
  token: z.string().trim().min(1).max(512),
  locale: z.string().trim().max(10).optional(),
});
export type ConfirmEmailChangeRequest = z.infer<typeof ConfirmEmailChangeRequestSchema>;

// Contraseña (spec account-credentials). Mismas reglas de longitud del registro.
export const ChangePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1).max(PASSWORD_MAX),
  newPassword: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
  revokeOtherSessions: z.boolean().default(false),
  locale: z.string().trim().max(10).optional(),
});
export type ChangePasswordRequest = z.input<typeof ChangePasswordRequestSchema>;

export const CreatePasswordRequestSchema = z.object({
  newPassword: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
  locale: z.string().trim().max(10).optional(),
});
export type CreatePasswordRequest = z.infer<typeof CreatePasswordRequestSchema>;

// Preferencias de la cuenta (spec account-preferences): hoy solo el idioma.
export const UpdatePreferencesRequestSchema = z.object({ locale: z.enum(routing.locales) });
export type UpdatePreferencesRequest = z.infer<typeof UpdatePreferencesRequestSchema>;

export const PreferencesResponseSchema = z.object({ locale: z.enum(routing.locales) });
export type PreferencesResponse = z.infer<typeof PreferencesResponseSchema>;

// --- Identidad musical (change rework-account-settings, Fase 2) ---

// Lista cerrada, con tope y sin repetidos (spec profile-music-identity).
const closedList = <T extends readonly [string, ...string[]]>(values: T, max: number) =>
  z
    .array(z.enum(values))
    .max(max, `Máximo ${max}`)
    .refine((items) => new Set(items).size === items.length, "Sin repetidos");

export const SelfRoleSchema = z.enum(SELF_ROLES);
// Un género es un slug de la taxonomía: aquí solo su formato; que exista como estilo visible lo
// verifica el servicio contra la base (openspec: show-genres, design D5).
export const GenreSchema = z.string().max(120).regex(GENRE_SLUG_PATTERN);
export const ListeningFormatSchema = z.enum(LISTENING_FORMATS);
export const PromptKeySchema = z.enum(PROMPT_KEYS);

// PUT /api/me/profile/music-identity: cualquier subconjunto de los tres campos; lo
// que se envía reemplaza al valor anterior (`[]` lo vacía).
export const UpdateMusicIdentityRequestSchema = z
  .object({
    selfRoles: closedList(SELF_ROLES, MUSIC_IDENTITY_LIMITS.selfRoles).optional(),
    genres: z
      .array(GenreSchema)
      .max(MUSIC_IDENTITY_LIMITS.genres, `Máximo ${MUSIC_IDENTITY_LIMITS.genres}`)
      .refine((items) => new Set(items).size === items.length, "Sin repetidos")
      .optional(),
    listeningFormats: closedList(LISTENING_FORMATS, MUSIC_IDENTITY_LIMITS.listeningFormats).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "No hay nada para actualizar" });
export type UpdateMusicIdentityRequest = z.infer<typeof UpdateMusicIdentityRequestSchema>;

export const MusicIdentityResponseSchema = z.object({
  selfRoles: z.array(SelfRoleSchema),
  genres: z.array(GenreSchema),
  listeningFormats: z.array(ListeningFormatSchema),
});
export type MusicIdentityResponse = z.infer<typeof MusicIdentityResponseSchema>;

// PUT/DELETE /api/me/profile/genres/{slug}: la lista de géneros resultante (openspec: redesign-genre-page).
export const IdentityGenresResponseSchema = z.object({ genres: z.array(GenreSchema) });
export type IdentityGenresResponse = z.infer<typeof IdentityGenresResponseSchema>;

// Respuesta de una pregunta del perfil: una línea, sin saltos, de 1 a 100 caracteres.
export const ProfilePromptInputSchema = z.object({
  promptKey: PromptKeySchema,
  answer: z
    .string()
    .trim()
    .min(1, "La respuesta no puede estar vacía")
    .max(MUSIC_IDENTITY_LIMITS.promptAnswer, `Máximo ${MUSIC_IDENTITY_LIMITS.promptAnswer} caracteres`)
    .refine(isSingleLine, "La respuesta es de una sola línea"),
});
export type ProfilePromptInput = z.infer<typeof ProfilePromptInputSchema>;

// PUT /api/me/profile/prompts reemplaza el conjunto completo, en el orden del array.
export const ReplacePromptsRequestSchema = z.object({
  prompts: z
    .array(ProfilePromptInputSchema)
    .max(MUSIC_IDENTITY_LIMITS.prompts, `Máximo ${MUSIC_IDENTITY_LIMITS.prompts} preguntas`)
    .refine((items) => new Set(items.map((item) => item.promptKey)).size === items.length, "Una pregunta no puede responderse dos veces"),
});
export type ReplacePromptsRequest = z.infer<typeof ReplacePromptsRequestSchema>;

export const ProfilePromptSchema = z.object({
  promptKey: PromptKeySchema,
  answer: z.string(),
  position: z.number().int(),
});
export const PromptsResponseSchema = z.object({ prompts: z.array(ProfilePromptSchema) });
export type PromptsResponse = z.infer<typeof PromptsResponseSchema>;

// --- Ciclo de vida de la cuenta (change rework-account-settings, Fase 3) ---

// Desactivar: la contraseña es el factor en cuentas con contraseña; en cuentas de
// Google no se envía (sesión reciente o `REAUTH_REQUIRED`).
export const DeactivateAccountRequestSchema = z.object({
  password: z.string().min(1).max(PASSWORD_MAX).optional(),
});
export type DeactivateAccountRequest = z.infer<typeof DeactivateAccountRequestSchema>;

// Eliminar: el usuario como confirmación, más el factor de identidad.
export const DeleteAccountRequestSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(PASSWORD_MAX).optional(),
});
export type DeleteAccountRequest = z.infer<typeof DeleteAccountRequestSchema>;

/** `GET /api/me/export`: la exportación de datos personales; el cliente solo la descarga como JSON. */
export const AccountExportResponseSchema = z.record(z.string(), z.unknown());
