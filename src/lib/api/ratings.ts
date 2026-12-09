import { apiFetch } from "./client";
import type { MyRatingsListResponse, MyRatingGroup, MyRatingSort, MyRatingTargetType } from "./schemas/my-ratings";
import { lazySchemas } from "./lazy-schemas";

const myRatingsSchemas = lazySchemas(() => import("./schemas/my-ratings"));

export interface MyRatingsFiltersParams {
  sort?: MyRatingSort;
  stars?: number;
  type?: MyRatingTargetType;
  year?: number;
  decade?: number;
  q?: string;
  group?: MyRatingGroup;
  /** Solo valoraciones sin puntaje (bandeja «Por afinar»). */
  untuned?: boolean;
}

function ratingsFiltersQuery(filters: MyRatingsFiltersParams = {}): string {
  const params = new URLSearchParams();
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.stars !== undefined) params.set("stars", String(filters.stars));
  if (filters.type) params.set("type", filters.type);
  if (filters.year !== undefined) params.set("year", String(filters.year));
  if (filters.decade !== undefined) params.set("decade", String(filters.decade));
  if (filters.q) params.set("q", filters.q);
  if (filters.group) params.set("group", filters.group);
  if (filters.untuned) params.set("untuned", "true");
  const query = params.toString();
  return query ? `&${query}` : "";
}

export function getMyRatings(
  page = 1,
  pageSize = 20,
  filters: MyRatingsFiltersParams = {},
): Promise<MyRatingsListResponse> {
  return apiFetch(
    `/api/me/ratings?page=${page}&pageSize=${pageSize}${ratingsFiltersQuery(filters)}`,
    myRatingsSchemas.MyRatingsListResponseSchema,
  );
}
