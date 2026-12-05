"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { RelativeDate } from "@/components/feed/feed-row-parts";
import { UserHoverCard } from "@/components/profiles/UserHoverCard";
import type { DiscoverListSummary } from "@/lib/api/schemas/lists";
import { presentList } from "@/lib/list-presentation";
import { PLATFORM_OWNER_NAME, titleLocaleOf } from "@/services/discovery/collections/titles";
import { ListCard } from "./ListCard";
import { SaveListButton } from "./SaveListButton";
import { entityTypeKey } from "./lists-shared";

// Tarjeta de una lista de la comunidad para la superficie `/lists`: tipo ·
// conteo · dueño · (guardados) · antigüedad, con la acción Guardar/Seguir. Se
// usa en las cuatro secciones (Destacadas, Populares, De seguidos, Recientes).
export function CommunityListCard({
  list,
  canSave,
  dense: denseProp = false,
  showDate = false,
  large = false,
  layout = "row",
}: {
  list: DiscoverListSummary;
  /** Hay sesión: se ofrece la acción Guardar/Seguir. */
  canSave: boolean;
  /** Variante compacta para las secciones de navegación (no Destacadas): recorta
   * guardados y antigüedad del meta para que la línea entre en una card angosta. */
  dense?: boolean;
  /** En la variante densa, muestra la antigüedad en lugar de los guardados (De la gente que sigues). */
  showDate?: boolean;
  /** Tarjeta grande: una única Destacada ocupa la fila como portada (con dos o más, la estantería). */
  large?: boolean;
  /** `shelf`: tarjeta de estantería (redesign-lists-page, D6). Su contenido es el de la variante densa. */
  layout?: "row" | "shelf";
}) {
  const t = useTranslations("lists");
  const locale = useLocale();
  // La estantería muestra lo mismo que la tarjeta densa: tipo y conteo, y dueño con fecha o guardados.
  const dense = denseProp || layout === "shelf";
  // Una colección generada se muestra con el título del idioma y enlaza directo a su ruta en Explorar
  // (redesign-lists-page, D2): antes iba a la ruta de usuario y una redirección la llevaba ahí.
  const shown = presentList(list, locale);
  const ownerName = list.owner.displayName ?? `@${list.owner.username}`;
  const hasSaves = typeof list.saveCount === "number" && list.saveCount > 0;

  const owner = list.generated ? (
    // Una colección generada es de la plataforma, no de un usuario: sin perfil al que enlazar (como en las guardadas).
    <span>{t("byOwner", { name: PLATFORM_OWNER_NAME[titleLocaleOf(locale)] })}</span>
  ) : (
    <UserHoverCard username={list.owner.username}>
      <Link href={`/users/${encodeURIComponent(list.owner.username)}`} className="transition-colors hover:text-paper">
        {t("byOwner", { name: ownerName })}
      </Link>
    </UserHoverCard>
  );

  // Marca "Oficial": contorno petróleo con check, no el bloque ámbar macizo de antes (la Regla de Rareza
  // reserva el ámbar; en Destacadas casi todas las tarjetas lo llevaban). Texto en `petrol-hover` y 12 px: el
  // `petrol` base sobre la tarjeta da ~3,6:1 de contraste y a 10 px no se lee.
  const badge = list.isOfficial ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded border border-petrol-hover/50 px-1.5 py-px font-data text-xs text-petrol-hover">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true" className="size-3">
        <path d="M5 12.5 10 17.5 19 7" />
      </svg>
      {t("officialBadge")}
    </span>
  ) : undefined;

  return (
    <ListCard
      href={shown.href}
      title={shown.title}
      coverThumbs={list.coverThumbs}
      itemCount={list.itemCount}
      entityType={list.entityType}
      description={list.description}
      dense={dense}
      large={large}
      layout={layout}
      previewNames={large ? list.previewNames : undefined}
      badge={badge}
      // Siempre dos líneas: qué es · cuánto (· guardados en la tarjeta completa), y de quién · cuándo (en las
      // secciones densas, de quién · guardados: la cifra que ordena Populares). Antes era una sola línea que
      // se partía a mitad y dejaba "hace 1 mes" o "por Fran" sueltos abajo.
      meta={
        <>
          <span>{t(entityTypeKey(list.entityType))}</span>
          <span aria-hidden>·</span>
          <span>{t("itemsCount", { count: list.itemCount })}</span>
          {!dense && hasSaves ? (
            <>
              <span aria-hidden>·</span>
              <span>{t("savesCount", { count: list.saveCount! })}</span>
            </>
          ) : null}
        </>
      }
      subMeta={
        <>
          {owner}
          {dense && !showDate ? (
            hasSaves ? (
              <>
                <span aria-hidden>·</span>
                <span>{t("savesCount", { count: list.saveCount! })}</span>
              </>
            ) : null
          ) : (
            <>
              <span aria-hidden>·</span>
              <RelativeDate iso={list.createdAt} />
            </>
          )}
        </>
      }
      actionPlacement="aside"
      action={
        canSave && !list.isOwn ? (
          <SaveListButton
            key={`${list.id}:${list.saved}:${list.following}`}
            listId={list.id}
            initialSaved={list.saved}
            initialFollowing={list.following}
            variant={dense ? "compact" : "full"}
          />
        ) : undefined
      }
    />
  );
}
