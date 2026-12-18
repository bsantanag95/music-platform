import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { parseLaminaIntent } from "@/lib/laminas/intent";
import { parseListingChoice } from "@/lib/listing";
import { requirePageUser } from "@/services/auth/page-auth";
import { getLaminaInspiration } from "@/services/laminas/laminas";
import { getTierInspiration } from "@/services/laminas/tiers";
import { getBracketInvitation } from "@/services/tournaments/tournaments";

/** Editor de cada `?nueva=` anterior (los nombres en español de las direcciones viejas). */
const NEW_EDITORS = { cuadro: "/brackets/new", tier: "/tier-lists/new", top: "/tops/new" } as const;

// Ya no arma nada (openspec: separate-game-editors, spec game-editors): cada juego tiene su editor. Esta dirección sigue viva solo como
// despachador temporal: `?desde=<id>` es la intención «Arma la tuya» del registro y de Google, que guardan solo el id y no saben de qué tipo de
// Lámina es, y `?nueva=` son los enlaces guardados. Sin ninguno válido se va a Mis juegos. `/me/cards/<id>` es otra ruta y no cambia.
export default async function CardsRedirectPage({ searchParams }: { searchParams?: Promise<{ desde?: string; nueva?: string }> }) {
  const user = await requirePageUser();
  const query = await searchParams;
  const locale = await getLocale();
  const inspirationId = parseLaminaIntent(query?.desde);
  const requested = parseListingChoice(query?.nueva, Object.keys(NEW_EDITORS) as (keyof typeof NEW_EDITORS)[]);

  if (inspirationId) {
    // Cada lectura devuelve `null` si no es de su tipo, no se puede ver o es propia: sin respuesta de ninguna, no se revela nada y va al Top.
    const [tier, bracket, top] = await Promise.all([
      getTierInspiration(inspirationId, user.id),
      getBracketInvitation(inspirationId, user.id),
      getLaminaInspiration(inspirationId, user.id),
    ]);
    const target = tier ? "/tier-lists/new" : bracket ? "/brackets/new" : "/tops/new";
    redirect(`/${locale}${target}${tier || bracket || top ? `?from=${inspirationId}` : ""}`);
  }
  redirect(`/${locale}${requested ? NEW_EDITORS[requested] : "/me/games"}`);
}
