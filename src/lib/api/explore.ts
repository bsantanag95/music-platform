import type { Cross } from "@/services/discovery/cross-params";
import { apiFetch } from "./client";
import { lazySchemas } from "./lazy-schemas";
import type { ExploreCrossResponse } from "./schemas/explore";

const exploreSchemas = lazySchemas(() => import("./schemas/explore"));

/** Discos de un cruce de género y década de la portada de Explorar. */
export function getExploreCross({ sound, decade }: Cross): Promise<ExploreCrossResponse> {
  const params = new URLSearchParams({ sound });
  if (decade !== null) params.set("decade", String(decade));
  return apiFetch(`/api/explore/cross?${params}`, exploreSchemas.ExploreCrossResponseSchema);
}
