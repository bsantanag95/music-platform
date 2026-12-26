// La ronda de la final de un cuadro, en SQL: la usan la actividad (un cuadro con campeón) y Mis juegos (uno sin terminar). Sale de
// `bracketFinalRound`, en un solo lugar para todos los formatos. Requiere `user_list` en la consulta.
import { sql } from "drizzle-orm";
import { BRACKET_FORMATS, bracketFinalRound, bracketLayoutOf } from "@/lib/brackets/seed";

const FORMAT = `"user_list"."lamina_format"`;
const fixed = BRACKET_FORMATS.filter((format) => bracketLayoutOf(format) !== "winner_stays");

export const BRACKET_FINAL_ROUND_SQL = sql.raw(
  // «El que gana sigue»: un duelo menos que participantes, y su formato lleva el número.
  `CASE WHEN ${FORMAT} LIKE 'w%' THEN substr(${FORMAT}, 2)::int - 1 ELSE CASE ${FORMAT} ${fixed.map((format) => `WHEN '${format}' THEN ${bracketFinalRound(format)}`).join(" ")} END END`,
);
