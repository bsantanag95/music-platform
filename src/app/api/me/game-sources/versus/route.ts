import { NextResponse, type NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { VERSUS_MODES, versusSideType } from "@/lib/brackets/versus";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { findVersusBetween } from "@/services/tournaments/tournaments";
import { versusTones } from "@/services/tournaments/versus";

/** Dos discos o dos artistas que se van a enfrentar: el duelo que ya existe y el color de cada lado (openspec: add-versus-albums, D8 y D11; add-versus-artists). Lo pide el alta, que exige sesión. */
export const GET = withErrorHandling(async (request: NextRequest) => {
  await requireUser();
  const mode = VERSUS_MODES.find((value) => value === request.nextUrl.searchParams.get("mode"));
  if (!mode) throw new ApiError("VALIDATION_ERROR", 400, "El parámetro mode no es válido");
  const [a, b] = [request.nextUrl.searchParams.get("a"), request.nextUrl.searchParams.get("b")];
  if (!a || !b || !isValidUuid(a) || !isValidUuid(b) || a === b) throw new ApiError("VALIDATION_ERROR", 400, "Los parámetros a y b deben ser dos ids distintos");
  const [versus, tones] = await Promise.all([findVersusBetween(mode, a, b), versusTones(versusSideType(mode), a, b)]);
  return NextResponse.json({ versus, tones });
});
