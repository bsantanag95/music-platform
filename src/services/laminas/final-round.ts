// Si un cuadro está terminado y quién lo ganó, en SQL: lo usan la actividad (un cuadro con campeón) y Mis juegos (uno sin terminar). Un solo
// lugar para todos los formatos: la ronda de la final sale de `bracketFinalRound`; «Canción por canción» no tiene final y se cuenta su marcador, como
// `versusState`. Requiere `user_list` en la consulta.
import { sql } from "drizzle-orm";
import { BRACKET_FORMATS, bracketFinalRound, bracketLayoutOf } from "@/lib/brackets/seed";

const FORMAT = `"user_list"."lamina_format"`;
const fixed = BRACKET_FORMATS.filter((format) => bracketLayoutOf(format) !== "winner_stays" && bracketLayoutOf(format) !== "versus");

const FINAL_ROUND = sql.raw(
  // «El que gana sigue»: un duelo menos que participantes, y su formato lleva el número.
  `CASE WHEN ${FORMAT} LIKE 'w%' THEN substr(${FORMAT}, 2)::int - 1 ELSE CASE ${FORMAT} ${fixed.map((format) => `WHEN '${format}' THEN ${bracketFinalRound(format)}`).join(" ")} END END`,
);

/** Hay elección en la final. Solo para los formatos que la tienen. */
const FINAL_PICK = sql`FROM bracket_pick p WHERE p.list_id = "user_list"."id" AND p.slot = 0 AND p.round = ${FINAL_ROUND}`;

const IS_VERSUS = sql.raw(`${FORMAT} LIKE 'v%'`);

/**
 * El lado que ganó un duelo «Canción por canción», o nulo si no terminó: todos los cruces resueltos y más canciones que el otro o, con empate, el
 * que eligió la persona. Las canciones del lado A van en las posiciones impares, y un cruce saltado (`automatic`) no suma.
 */
const VERSUS_WINNER_SIDE = sql`(
  SELECT CASE
    WHEN count(*) < substr("user_list"."lamina_format", 2)::int THEN NULL
    WHEN count(*) FILTER (WHERE NOT p.automatic AND i.position % 2 = 1) > count(*) FILTER (WHERE NOT p.automatic AND i.position % 2 = 0) THEN 'a'
    WHEN count(*) FILTER (WHERE NOT p.automatic AND i.position % 2 = 1) < count(*) FILTER (WHERE NOT p.automatic AND i.position % 2 = 0) THEN 'b'
    ELSE "user_list"."tie_side" END
  FROM bracket_pick p JOIN user_list_item i ON i.id = p.winner_item_id
  WHERE p.list_id = "user_list"."id"
)`;

/** El cuadro está terminado. */
export const BRACKET_FINISHED_SQL = sql<boolean>`(CASE WHEN ${IS_VERSUS} THEN ${VERSUS_WINNER_SIDE} IS NOT NULL ELSE EXISTS (SELECT 1 ${FINAL_PICK}) END)`;

/** Cómo se llama quien ganó: el disco, la canción o el artista de la final, o el lado que ganó canción por canción. Nulo sin terminar. */
export const BRACKET_CHAMPION_TITLE_SQL = sql<string | null>`(CASE WHEN ${IS_VERSUS} THEN (
  SELECT COALESCE(rg.title, a.name) FROM tournament_side s LEFT JOIN release_group rg ON rg.id = s.release_group_id LEFT JOIN artist a ON a.id = s.artist_id
  WHERE s.tournament_id = "user_list"."tournament_id" AND s.side = ${VERSUS_WINNER_SIDE}
) ELSE (
  SELECT COALESCE(a.name, rg.title, r.title)
  FROM (SELECT p.winner_item_id ${FINAL_PICK} LIMIT 1) f
  JOIN user_list_item i ON i.id = f.winner_item_id
  LEFT JOIN artist a ON a.id = i.artist_id
  LEFT JOIN release_group rg ON rg.id = i.release_group_id
  LEFT JOIN recording r ON r.id = i.recording_id
) END)`;
