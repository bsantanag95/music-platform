// Filas simuladas de las fuentes de actividad con su clave de orden (`sortAt`), como la lee el SQL real
// (`sortKeySql` de `src/services/feed/cursor.ts`): la fecha por la que ordena la fuente en UTC con microsegundos.
// `updatedAt` primero (valoraciones, reseñas, listas), luego `createdAt` y `at` (Caminos).

function microIso(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const date = value instanceof Date ? value : new Date(String(value));
  return date.toISOString().replace("Z", "000Z");
}

export function withSortAt<T>(rows: T[]): T[] {
  return rows.map((row) => {
    if (typeof row !== "object" || row === null || "sortAt" in row) return row;
    const record = row as Record<string, unknown>;
    const sortAt = microIso(record.updatedAt) ?? microIso(record.createdAt) ?? microIso(record.at);
    return sortAt ? ({ ...record, sortAt } as T) : row;
  });
}
