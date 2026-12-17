import { NextResponse, type NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { INSTRUMENTS, type Instrument } from "@/lib/musicians";
import { withErrorHandling } from "@/lib/with-error-handling";
import { MUSICIANS_MAX_PAGE, suggestMusicians } from "@/services/catalog/musicians";

// Sugerencias de músicos por instrumento para armar un torneo (openspec: add-musician-tournaments). Solo lecturas locales.
export const GET = withErrorHandling(async (request: NextRequest) => {
  const instrument = request.nextUrl.searchParams.get("instrument");
  if (!(INSTRUMENTS as readonly (string | null)[]).includes(instrument)) {
    throw new ApiError("VALIDATION_ERROR", 400, `El parámetro instrument debe ser ${INSTRUMENTS.join(", ")}`);
  }
  const page = Number(request.nextUrl.searchParams.get("page") ?? "1");
  if (!Number.isInteger(page) || page < 1 || page > MUSICIANS_MAX_PAGE) {
    throw new ApiError("VALIDATION_ERROR", 400, `El parámetro page debe ser un entero de 1 a ${MUSICIANS_MAX_PAGE}`);
  }
  return NextResponse.json(await suggestMusicians(instrument as Instrument, page), { headers: { "Cache-Control": "private, max-age=60" } });
});
