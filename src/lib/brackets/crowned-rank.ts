// Orden y puestos de «Los más coronados» (openspec: add-most-crowned-ranking). Funciones puras, sin la base.

export interface CrownedTotals {
  ref: string;
  champion: number;
  finals: number;
  won: number;
  played: number;
  tournaments: number;
}

const winRate = (row: Pick<CrownedTotals, "won" | "played">) => (row.played > 0 ? row.won / row.played : 0);

/**
 * Orden y puestos (D2): veces campeón, luego finales, luego porcentaje de cruces ganados; el nombre solo para que el orden sea estable.
 * Comparten puesto quienes tienen los mismos títulos y finales («1.», «1.», «3.»). Función pura.
 */
export function rankCrowned<T extends CrownedTotals>(rows: readonly T[], nameOf: (row: T) => string): Array<T & { rank: number }> {
  const sorted = [...rows].sort(
    (a, b) => b.champion - a.champion || b.finals - a.finals || winRate(b) - winRate(a) || nameOf(a).localeCompare(nameOf(b)) || a.ref.localeCompare(b.ref),
  );
  return sorted.map((row, index) => {
    let rank = index + 1;
    for (let i = index - 1; i >= 0 && sorted[i]!.champion === row.champion && sorted[i]!.finals === row.finals; i--) rank = i + 1;
    return { ...row, rank };
  });
}

