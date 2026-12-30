"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { albumHref } from "@/lib/catalog-links";
import { ListsContainingItemPanel } from "@/components/lists/ListsContainingItemPanel";
import { addWantedEntries } from "@/lib/api/wanted";
import { AlbumQuickActions } from "./AlbumQuickActions";

interface AlbumCardMenuProps {
  item: { id: string; title: string };
  /** Hay sesión: el menú pide las marcas del disco y habilita Guardar/Seguir en "Ver en listas". */
  authenticated?: boolean;
  /** Ubicación del menú "…": `fixed` dentro de un contenedor con scroll (riel horizontal de Explorar). */
  positioning?: "absolute" | "fixed";
  /** Esquina de la carátula donde va el botón. */
  className?: string;
}

/**
 * Menú "…" de una tarjeta de álbum de Explorar (openspec: extend-album-quick-actions): las acciones del disco más las que solo ofrece
 * Explorar, "Ver en listas" y las de colección (el spec `collection-wishlist` exige "Lo busco" aquí). Lo comparten `AlbumCard` y los
 * tops numerados de la comunidad (`PopularTop`). Va dentro de un contenedor `group/card relative` y **fuera** del enlace de la tarjeta;
 * el panel de listas y el aviso quedan al final de ese contenedor.
 */
export function AlbumCardMenu({ item, authenticated = false, positioning = "absolute", className = "right-4 top-4" }: AlbumCardMenuProps) {
  const t = useTranslations("lists");
  const tCollection = useTranslations("collection");
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showingInLists, setShowingInLists] = useState(false);
  const [wantedBusy, setWantedBusy] = useState(false);
  const [status, setStatus] = useState<"wantedAdded" | "wantedError" | null>(null);

  // Alta rápida a la wishlist: una sola variante sin formato ni atributos, sin abrir ningún
  // formulario (openspec: add-collection-wishlist). Cierra el menú para que se vea el resultado.
  const handleWantIt = async () => {
    setMenuOpen(false);
    if (!authenticated) {
      router.push("/auth/login");
      return;
    }
    if (wantedBusy) return;
    setWantedBusy(true);
    try {
      await addWantedEntries({ releaseGroupId: item.id, entries: [{}] });
      setStatus("wantedAdded");
    } catch {
      setStatus("wantedError");
    } finally {
      setWantedBusy(false);
    }
  };

  // Lleva al flujo de "Ya la tengo" en la página de álbum, ya abierto.
  const handleHaveIt = () => {
    setMenuOpen(false);
    router.push(authenticated ? `${albumHref(null, item.title, item.id)}?collection=have` : "/auth/login");
  };

  const extraButton = "font-data text-xs text-amber underline-offset-2 hover:underline disabled:opacity-50";

  return (
    <>
      <AlbumQuickActions
        item={item}
        authenticated={authenticated}
        open={menuOpen}
        onOpenChange={setMenuOpen}
        variant="cover"
        positioning={positioning}
        className={`!absolute ${className} ${
          menuOpen
            ? "opacity-100"
            : "opacity-0 focus-within:opacity-100 group-hover/card:opacity-100 [@media(hover:none)]:opacity-100"
        }`}
        extraActions={
          <>
            <button
              type="button"
              className={extraButton}
              onClick={() => {
                setMenuOpen(false);
                setShowingInLists((current) => !current);
              }}
            >
              {t("showInLists")}
            </button>
            <button type="button" className={extraButton} disabled={wantedBusy} onClick={() => void handleWantIt()}>
              {tCollection("menuWantIt")}
            </button>
            <button type="button" className={extraButton} onClick={handleHaveIt}>
              {tCollection("menuHaveIt")}
            </button>
          </>
        }
      />
      {showingInLists && (
        <ListsContainingItemPanel
          target={{ type: "release-group", id: item.id }}
          canSave={authenticated}
          onClose={() => setShowingInLists(false)}
        />
      )}
      {status && (
        <span role="status" aria-live="polite" className="font-data text-xs text-paper-muted">
          {status === "wantedAdded" ? tCollection("quickWantedAdded") : tCollection("saveError")}
        </span>
      )}
    </>
  );
}
