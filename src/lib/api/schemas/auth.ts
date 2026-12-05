// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN, USERNAME_REGEX } from "@/services/auth/account-rules";
import { routing } from "@/i18n/routing";

export const RegisterRequestSchema = z.object({
  username: z
    .string()
    .trim()
    .min(USERNAME_MIN)
    .max(USERNAME_MAX)
    .regex(USERNAME_REGEX),
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
  // Casilla de los Términos del servicio (openspec: add-terms-acceptance): sin ella no hay alta.
  acceptTerms: z.literal(true),
  // Locale para el correo de verificación (change add-email-verification).
  locale: z.string().trim().max(10).optional(),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  identifier: z.string().trim().min(1).max(320),
  password: z.string().min(1).max(PASSWORD_MAX),
  // Mantener la sesión en el dispositivo (change add-keep-signed-in); ausente = sí.
  remember: z.boolean().optional(),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

// Recuperación de contraseña (change add-password-reset). El locale se valida
// de nuevo en el servidor contra los locales soportados; acá solo viaja como
// string opcional desde el formulario.
export const ForgotPasswordRequestSchema = z.object({
  email: z.email().max(320).transform((value) => value.toLowerCase()),
  locale: z.string().trim().max(10).optional(),
});
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;

export const ResetPasswordRequestSchema = z.object({
  token: z.string().trim().min(1).max(512),
  password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
});
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;

// Verificación de email (change add-email-verification).
export const VerifyEmailRequestSchema = z.object({
  token: z.string().trim().min(1).max(512),
});
export type VerifyEmailRequest = z.infer<typeof VerifyEmailRequestSchema>;

export const ResendEmailRequestSchema = z.object({
  locale: z.string().trim().max(10).optional(),
});
export type ResendEmailRequest = z.infer<typeof ResendEmailRequestSchema>;

export const AuthUserSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  email: z.email(),
  displayName: z.string().nullable(),
  // Idioma preferido guardado en la cuenta (spec account-preferences); el login
  // lo usa para llevar a la persona a su idioma. Ausente/nulo = sin preferencia.
  locale: z.enum(routing.locales).nullable().optional(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const AuthResponseSchema = z.object({ user: AuthUserSchema });
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const LogoutResponseSchema = z.object({ ok: z.literal(true) });
