import { apiFetch } from "./client";
import {
  OnboardingResponseSchema,
  SuggestedArtistsResponseSchema,
  type OnboardingResponse,
  type SuggestedArtistsResponse,
} from "./schemas/profiles";

/**
 * Cierra el onboarding de dos puertas: crea los favoritos de álbum de la
 * Puerta 1 (posiblemente vacíos) y marca al usuario como onboardeado.
 * Idempotente en el servidor.
 */
export function completeOnboarding(
  albumReleaseGroupIds: string[],
): Promise<OnboardingResponse> {
  return apiFetch("/api/me/onboarding", OnboardingResponseSchema, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ albumReleaseGroupIds }),
  });
}

/**
 * «De tu estantería» (redesign-welcome-phase3): artistas principales de los álbumes favoritos que la persona
 * aún no sigue. Solo lecturas locales en el servidor.
 */
export function getSuggestedArtists(): Promise<SuggestedArtistsResponse> {
  return apiFetch("/api/me/onboarding/suggested-artists", SuggestedArtistsResponseSchema);
}
