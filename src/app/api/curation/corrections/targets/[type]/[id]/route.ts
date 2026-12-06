import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { getCorrectionTarget } from "@/services/catalog-reports/corrections";
import { correctionRefOf } from "./params";

// Los datos corregibles de una ficha (openspec: add-protected-catalog-corrections). Solo `catalog.curate`.
export const GET = withErrorHandling(
  async (_request: NextRequest, { params }: { params: Promise<{ type: string; id: string }> }) => {
    const user = await requirePermission("catalog.curate");
    return NextResponse.json(await getCorrectionTarget(user.id, correctionRefOf(await params)));
  },
);
