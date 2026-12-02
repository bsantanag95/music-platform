import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { parseCursorPagination } from "@/lib/api/pagination";
import { requireUser } from "@/services/auth/authorization";
import { listMyRecentActivity } from "@/services/home/home";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url);
  const { cursor, pageSize } = parseCursorPagination(searchParams);
  const user = await requireUser();
  const result = await listMyRecentActivity(user.id, cursor, pageSize);
  return NextResponse.json(result);
});
