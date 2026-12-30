import { afterEach, describe, it, expect, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { FeedActivityList } from "./FeedActivityList";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { FeedEntry } from "@/lib/api/schemas/feed";
import { scoreChipText } from "@/test/score-chip";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/catalog/CoverThumb", () => ({
  CoverThumb: ({ cover, label, className }: { cover: string | null; label: string; className?: string }) => (
    <span data-testid="cover-thumb" data-cover={cover ?? ""} data-class={className ?? ""}>
      {label}
    </span>
  ),
}));

const author = { id: "u1", username: "fran", displayName: "Fran" };

function comment(overrides: Partial<Extract<FeedEntry, { kind: "comment" }>> = {}): FeedEntry {
  return {
    kind: "comment",
    id: "c1",
    body: "Cada vez que lo vuelvo a poner encuentro algo nuevo.",
    language: null,
    createdAt: "2026-08-01T00:00:00Z",
    target: {
      type: "release-group",
      id: "rg1",
      title: "Currents",
      artistName: "Tame Impala",
      coverThumbUrl: "https://cover/1.jpg",
    },
    author,
    ...overrides,
  };
}

function favorite(): FeedEntry {
  return {
    kind: "favorite",
    id: "f1",
    targetType: "release-group",
    audience: "public",
    createdAt: "2026-08-02T00:00:00Z",
    target: {
      id: "rg2",
      title: "Appetite for Destruction",
      artistName: "Guns N' Roses",
      artistId: "art-gnr",
      coverThumbUrl: "https://cover/2.jpg",
    },
    author,
  };
}

function rating(overrides: Partial<Extract<FeedEntry, { kind: "rating" }>> = {}): FeedEntry {
  return {
    kind: "rating",
    id: "r1",
    stars: "4.5",
    detailedScore: 87,
    createdAt: "2026-08-04T00:00:00Z",
    target: {
      type: "release-group",
      id: "rg3",
      title: "In Rainbows",
      artistName: "Radiohead",
      coverThumbUrl: null,
    },
    author,
    ...overrides,
  };
}

function review(overrides: Partial<Extract<FeedEntry, { kind: "review" }>> = {}): FeedEntry {
  return {
    kind: "review",
    id: "rev1",
    title: "Un disco para volver",
    body: "La producción respira y cada tema encuentra su lugar sin apuro.",
    language: null,
    createdAt: "2026-08-05T00:00:00Z",
    target: {
      type: "release-group",
      id: "rg7",
      title: "A Moon Shaped Pool",
      artistName: "Radiohead",
      coverThumbUrl: "https://cover/7.jpg",
    },
    author,
    ...overrides,
  };
}

function follow(overrides: Partial<Extract<FeedEntry, { kind: "follow" }>> = {}): FeedEntry {
  return {
    kind: "follow",
    id: "fo1",
    createdAt: "2026-08-06T00:00:00Z",
    author,
    followedUser: { id: "u9", username: "ana", displayName: "Ana" },
    ...overrides,
  };
}

function followArtist(overrides: Partial<Extract<FeedEntry, { kind: "follow-artist" }>> = {}): FeedEntry {
  return {
    kind: "follow-artist",
    id: "fa1",
    createdAt: "2026-08-07T00:00:00Z",
    author,
    artist: { id: "art9", name: "Radiohead" },
    ...overrides,
  };
}

function listen(overrides: Partial<Extract<FeedEntry, { kind: "listen" }>> = {}): FeedEntry {
  return {
    kind: "listen",
    id: "l1",
    listenContext: "first_listen",
    body: null,
    reaction: null,
    audience: "public",
    createdAt: "2026-08-03T00:00:00Z",
    target: {
      type: "recording",
      id: "rec1",
      title: "Fear of the Dark",
      subtitle: null,
      artistName: "Iron Maiden",
      coverThumbUrl: null,
    },
    author,
    ...overrides,
  };
}

function albumSongRating(songId: string, overrides: Partial<Extract<FeedEntry, { kind: "rating" }>> = {}): FeedEntry {
  return {
    kind: "rating",
    id: `sweep-${songId}`,
    stars: "4.0",
    detailedScore: null,
    createdAt: "2026-08-09T00:00:00Z",
    target: {
      type: "recording",
      id: songId,
      title: `Tema ${songId}`,
      artistName: "Sabrina Carpenter",
      albumId: "alb-9",
      albumTitle: "Man's Best Friend",
      coverThumbUrl: null,
    },
    author,
    ...overrides,
  };
}

function albumSongFavorite(songId: string, overrides: Partial<Extract<FeedEntry, { kind: "favorite" }>> = {}): FeedEntry {
  return {
    kind: "favorite",
    id: `sweep-fav-${songId}`,
    targetType: "recording",
    audience: "public",
    createdAt: "2026-08-09T00:00:00Z",
    target: {
      id: songId,
      title: `Tema ${songId}`,
      artistName: "Sabrina Carpenter",
      albumId: "alb-9",
      albumTitle: "Man's Best Friend",
      coverThumbUrl: null,
    },
    author,
    ...overrides,
  };
}

describe("FeedActivityList", () => {
  it("un comentario asienta el cuerpo completo como cita y abre con su carátula", () => {
    renderWithIntl(<FeedActivityList entries={[comment()]} />);

    const body = screen.getByText("Cada vez que lo vuelvo a poner encuentro algo nuevo.");
    expect(body).toBeInTheDocument();
    expect(screen.getByTestId("cover-thumb")).toHaveAttribute("data-cover", "https://cover/1.jpg");
  });

  it("un comentario de artista muestra su tema junto al verbo (add-artist-comment-topics)", () => {
    renderWithIntl(<FeedActivityList entries={[comment({ topic: "albums" })]} variant="feed" />);
    expect(screen.getByText("Álbumes")).toBeInTheDocument();
  });

  it("un comentario sin tema no muestra ninguno", () => {
    renderWithIntl(<FeedActivityList entries={[comment()]} variant="feed" />);
    expect(screen.queryByText("Álbumes")).not.toBeInTheDocument();
    expect(screen.queryByText("General")).not.toBeInTheDocument();
  });

  it("un comentario se muestra en redonda y sin comillas — crítica u humor, no una impresión sentida", () => {
    renderWithIntl(<FeedActivityList entries={[comment()]} />);

    const body = screen.getByText("Cada vez que lo vuelvo a poner encuentro algo nuevo.");
    expect(body.className).toMatch(/border-l/);
    expect(body.className).not.toMatch(/italic/);
    expect(body.className).not.toMatch(/bg-ink-surface/);
    expect(body.textContent).toBe("Cada vez que lo vuelvo a poner encuentro algo nuevo.");
  });

  it("una nota de escucha se muestra en cursiva y entre comillas — la misma voz que /me/diary", () => {
    renderWithIntl(<FeedActivityList entries={[listen({ body: "Me voló la cabeza" })]} />);

    const body = screen.getByText(
      (_, node) => node?.tagName === "P" && node?.textContent === "“Me voló la cabeza”",
    );
    expect(body.className).toMatch(/border-l/);
    expect(body.className).toMatch(/italic/);
  });

  it("toda fila abre con la celda izquierda: carátula si hay, disco si no", () => {
    renderWithIntl(
      <FeedActivityList entries={[favorite(), listen({ id: "l9" })]} />,
    );

    const cells = screen.getAllByTestId("cover-thumb");
    expect(cells).toHaveLength(2);
    expect(cells[0]).toHaveAttribute("data-cover", "https://cover/2.jpg"); // favorito de álbum
    expect(cells[1]).toHaveAttribute("data-cover", ""); // escucha de canción → disco
  });

  it("muestra el artista debajo del título para álbumes y canciones", () => {
    renderWithIntl(<FeedActivityList entries={[favorite()]} />);

    expect(screen.getByText("Appetite for Destruction")).toBeInTheDocument();
    expect(screen.getByText("Guns N' Roses")).toBeInTheDocument();
  });

  describe("enlace al artista acreditado (add-feed-artist-link)", () => {
    it("el nombre del artista es un enlace a su página cuando el objetivo es un álbum o canción", () => {
      renderWithIntl(<FeedActivityList entries={[favorite()]} />);

      expect(screen.getByRole("link", { name: "Guns N' Roses" })).toHaveAttribute(
        "href",
        "/artist/art-gnr",
      );
    });

    it("sin artistId (fuente que no lo puebla), el nombre del artista se muestra como texto plano", () => {
      renderWithIntl(
        <FeedActivityList
          entries={[
            rating({
              target: { type: "release-group", id: "rgx", title: "Disco", artistName: "Sin id", coverThumbUrl: null },
            }),
          ]}
        />,
      );

      expect(screen.getByText("Sin id")).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Sin id" })).not.toBeInTheDocument();
    });

    it("un objetivo de tipo artista no duplica el enlace (el título ya enlaza ahí)", () => {
      renderWithIntl(
        <FeedActivityList
          entries={[
            comment({
              target: { type: "artist", id: "art9", title: "Radiohead", artistName: null, coverThumbUrl: null },
            }),
          ]}
        />,
      );

      // un solo enlace "Radiohead": el del título, no uno adicional de artista
      expect(screen.getAllByRole("link", { name: "Radiohead" })).toHaveLength(1);
    });
  });

  it("un rating con puntaje detallado muestra `87/100` en lugar de las estrellas en número (expand-feed-coverage)", () => {
    renderWithIntl(<FeedActivityList entries={[rating()]} />);

    // el puntaje reemplaza al número de estrellas, nunca ambos
    expect(screen.getByText(scoreChipText("87/100"))).toBeInTheDocument();
    expect(screen.queryByText("4,5")).not.toBeInTheDocument();
    // la etiqueta accesible incluye estrellas y puntaje
    expect(screen.getByRole("img", { name: "4,5 de 5 estrellas, 87 de 100" })).toBeInTheDocument();
    // el verbo del metadato es corto, no "Valoró con 4,5 estrellas"
    expect(screen.queryByText(/Valoró con/)).not.toBeInTheDocument();
  });

  it("un rating sin puntaje detallado muestra el número de estrellas", () => {
    renderWithIntl(<FeedActivityList entries={[rating({ detailedScore: null })]} />);

    expect(screen.getByText("4,5")).toBeInTheDocument();
    expect(screen.queryByText(/\/100/)).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "4,5 de 5 estrellas" })).toBeInTheDocument();
  });

  it("una entrada repetida entre páginas (paginación por offset corrida) se muestra una sola vez", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    renderWithIntl(<FeedActivityList entries={[favorite(), rating(), rating()]} />);

    expect(screen.getAllByText(scoreChipText("87/100"))).toHaveLength(1);
    expect(errors).not.toHaveBeenCalledWith(expect.stringContaining("same key"), expect.anything(), expect.anything());
    errors.mockRestore();
  });

  it("el rastro propio también muestra el puntaje detallado", () => {
    renderWithIntl(<FeedActivityList entries={[rating()]} variant="self" />);

    expect(screen.getByText(scoreChipText("87/100"))).toBeInTheDocument();
  });

  it("una escucha sin nota con reacción la muestra inline y no abre panel de prosa", () => {
    const { container } = renderWithIntl(
      <FeedActivityList entries={[listen({ reaction: "loved" })]} />,
    );

    expect(screen.getByText("Me encantó")).toBeInTheDocument();
    expect(container.querySelector("p.bg-ink-surface")).toBeNull();
  });

  it("la fecha se muestra relativa y conserva el ISO en el elemento de tiempo", () => {
    const { container } = renderWithIntl(<FeedActivityList entries={[comment()]} />);

    const time = container.querySelector("time");
    expect(time).toHaveAttribute("dateTime", "2026-08-01T00:00:00Z");
    expect(time?.textContent).not.toBe("2026-08-01T00:00:00Z");
  });

  it("colapsa 3 escuchas seguidas de un autor en una fila con los títulos", () => {
    const runEntries = [
      listen({ id: "l1", target: { type: "recording", id: "r1", title: "Uno", subtitle: null, artistName: null, coverThumbUrl: null } }),
      listen({ id: "l2", target: { type: "recording", id: "r2", title: "Dos", subtitle: null, artistName: null, coverThumbUrl: null } }),
      listen({ id: "l3", target: { type: "recording", id: "r3", title: "Tres", subtitle: null, artistName: null, coverThumbUrl: null } }),
    ];
    renderWithIntl(<FeedActivityList entries={runEntries} />);

    expect(screen.getByText(/registró 3 escuchas/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Uno" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tres" })).toBeInTheDocument();
    // una sola fila: ninguna celda de carátula
    expect(screen.queryByTestId("cover-thumb")).not.toBeInTheDocument();
  });

  describe("tramo de álbum: agrupación por tipo no contigua (add-feed-album-sweep)", () => {
    it("3 canciones valoradas del mismo álbum se agrupan con la fila genérica ya existente", () => {
      renderWithIntl(
        <FeedActivityList
          entries={[
            albumSongRating("s1"),
            albumSongRating("s2"),
            albumSongRating("s3"),
          ]}
        />,
      );

      expect(screen.getByText(/valoró 3 canciones/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Tema s1" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Tema s3" })).toBeInTheDocument();
    });

    it("escucha + rating por canción se agrupan por tipo, aunque nunca hay dos seguidas del mismo kind", () => {
      renderWithIntl(
        <FeedActivityList
          entries={[
            listen({ id: "ls1", target: { type: "recording", id: "s1", title: "Tema s1", subtitle: null, artistName: "Sabrina Carpenter", albumId: "alb-9", albumTitle: "Man's Best Friend", coverThumbUrl: null } }),
            albumSongRating("s1"),
            listen({ id: "ls2", target: { type: "recording", id: "s2", title: "Tema s2", subtitle: null, artistName: "Sabrina Carpenter", albumId: "alb-9", albumTitle: "Man's Best Friend", coverThumbUrl: null } }),
            albumSongRating("s2"),
            listen({ id: "ls3", target: { type: "recording", id: "s3", title: "Tema s3", subtitle: null, artistName: "Sabrina Carpenter", albumId: "alb-9", albumTitle: "Man's Best Friend", coverThumbUrl: null } }),
            albumSongRating("s3"),
          ]}
        />,
      );

      // dos filas de grupo: 3 ratings + 3 escuchas
      expect(screen.getByText(/valoró 3 canciones/)).toBeInTheDocument();
      expect(screen.getByText(/registró 3 escuchas/)).toBeInTheDocument();
    });

    it("solo 2 canciones valoradas no alcanza el umbral: se muestran como filas normales", () => {
      renderWithIntl(<FeedActivityList entries={[albumSongRating("s1"), albumSongRating("s2")]} />);

      expect(screen.queryByText(/valoró 2 canciones/)).not.toBeInTheDocument();
      expect(screen.getByText("Tema s1")).toBeInTheDocument();
      expect(screen.getByText("Tema s2")).toBeInTheDocument();
    });

    it("en variant self omite el autor pero conserva las canciones enlazadas", () => {
      renderWithIntl(
        <FeedActivityList
          variant="self"
          entries={[albumSongRating("s1"), albumSongRating("s2"), albumSongRating("s3")]}
        />,
      );

      expect(screen.queryByRole("link", { name: "Fran" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Tema s1" })).toBeInTheDocument();
    });

    it("marcar 3 canciones como favorito (sin rating) también se agrupa", () => {
      renderWithIntl(
        <FeedActivityList
          entries={[albumSongFavorite("s1"), albumSongFavorite("s2"), albumSongFavorite("s3")]}
        />,
      );

      expect(screen.getByText(/marcó 3 favoritos/)).toBeInTheDocument();
    });

    it("un favorito agregado y quitado entre ratings no le quita al grupo de ratings la chance de formarse", () => {
      renderWithIntl(
        <FeedActivityList
          entries={[
            albumSongRating("s1"),
            albumSongFavorite("s2"),
            albumSongRating("s2"),
            albumSongRating("s3"),
          ]}
        />,
      );

      expect(screen.getByText(/valoró 3 canciones/)).toBeInTheDocument();
      // el favorito de paso sigue mostrándose, como su propia fila suelta
      expect(screen.getByText(/Marcó como favorito/)).toBeInTheDocument();
    });
  });

  describe("pico de rotación (add-feed-rotation-peak)", () => {
    const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
    const sameSong = (createdAt: string): FeedEntry =>
      listen({
        id: `sp-${createdAt}`,
        createdAt,
        target: { type: "recording", id: "rec-rot", title: "Otra vez", subtitle: null, artistName: "Tortoise", coverThumbUrl: null },
      });

    it("una corrida de escuchas del mismo tema se muestra como 'En rotación', no como lista de títulos", () => {
      renderWithIntl(
        <FeedActivityList entries={[sameSong(daysAgo(1)), sameSong(daysAgo(3)), sameSong(daysAgo(5))]} />,
      );

      expect(screen.getByText(/En rotación · 3 registros esta semana/)).toBeInTheDocument();
      // el título del objetivo, enlazado, una sola vez
      expect(screen.getByRole("link", { name: "Otra vez" })).toHaveAttribute("href", "/song/rec-rot");
      expect(screen.queryByText(/registró 3 escuchas/)).not.toBeInTheDocument();
      // fila subordinada: sin celda de carátula
      expect(screen.queryByTestId("cover-thumb")).not.toBeInTheDocument();
    });

    it("no muestra métricas de gamificación", () => {
      const { container } = renderWithIntl(
        <FeedActivityList entries={[sameSong(daysAgo(1)), sameSong(daysAgo(2)), sameSong(daysAgo(4))]} />,
      );

      expect(container.textContent).not.toMatch(/🔥|racha|veces/i);
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    it("en el rastro reciente (self) el pico no repite el nombre del propio usuario", () => {
      renderWithIntl(
        <FeedActivityList
          variant="self"
          entries={[sameSong(daysAgo(1)), sameSong(daysAgo(2)), sameSong(daysAgo(3))]}
        />,
      );

      expect(screen.getByText(/En rotación · 3 registros esta semana/)).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Fran" })).not.toBeInTheDocument();
    });
  });

  it("colapsa 3 valoraciones seguidas de un autor en una fila con títulos y valores", () => {
    const runEntries = [
      rating({ id: "r1", stars: "4.5", detailedScore: 87, target: { type: "release-group", id: "rg1", title: "Uno", artistName: null, coverThumbUrl: null } }),
      rating({ id: "r2", stars: "3.0", detailedScore: null, target: { type: "release-group", id: "rg2", title: "Dos", artistName: null, coverThumbUrl: null } }),
      rating({ id: "r3", stars: "5.0", detailedScore: 100, target: { type: "release-group", id: "rg3", title: "Tres", artistName: null, coverThumbUrl: null } }),
    ];
    renderWithIntl(<FeedActivityList entries={runEntries} />);

    expect(screen.getByText(/valoró 3 discos/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Uno" })).toBeInTheDocument();
    // forma compacta: `★ 87/100` con puntaje, `★ 3,0` sin él — siempre con la estrella
    // el puntaje va en su ficha de color (color-scores-sitewide), tras la estrella ámbar
    expect(screen.getByText(scoreChipText("87/100"))).toHaveAttribute("data-level", "high");
    expect(screen.getByText("3,0")).toBeInTheDocument();
    expect(screen.getByText(scoreChipText("100/100"))).toHaveAttribute("data-level", "veryHigh");
    expect(screen.getAllByText("★")).toHaveLength(3);
    expect(screen.queryByText(/4,5/)).not.toBeInTheDocument();
    // una sola fila: ninguna fila de estrellas individual, ninguna celda de carátula
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cover-thumb")).not.toBeInTheDocument();
  });

  it("una reseña abre con el verbo, muestra el título como titular y asienta el cuerpo como cita en redonda con borde propio", () => {
    renderWithIntl(<FeedActivityList entries={[review()]} />);

    expect(screen.getByText(/Reseñó/)).toBeInTheDocument();
    expect(screen.getByText("Un disco para volver")).toBeInTheDocument();
    const body = screen.getByText(
      "La producción respira y cada tema encuentra su lugar sin apuro.",
    );
    expect(body.className).toMatch(/border-petrol/);
    expect(body.className).not.toMatch(/italic/);
    expect(screen.getByTestId("cover-thumb")).toHaveAttribute("data-cover", "https://cover/7.jpg");
  });

  it("una reseña sin título usa solo el verbo, sin rótulo ni titular", () => {
    renderWithIntl(<FeedActivityList entries={[review({ title: null })]} />);

    expect(screen.getByText(/Reseñó/)).toBeInTheDocument();
    expect(screen.queryByText("Reseña")).not.toBeInTheDocument();
  });

  it("una reseña corta la corrida de valoraciones y no se pliega con ellas", () => {
    renderWithIntl(
      <FeedActivityList
        entries={[
          rating({ id: "r1", target: { type: "release-group", id: "rg1", title: "Uno", artistName: null, coverThumbUrl: null } }),
          rating({ id: "r2", target: { type: "release-group", id: "rg2", title: "Dos", artistName: null, coverThumbUrl: null } }),
          review({ id: "rev9" }),
          rating({ id: "r3", target: { type: "release-group", id: "rg3", title: "Tres", artistName: null, coverThumbUrl: null } }),
        ]}
      />,
    );

    // 2 + 1 + 1 entradas sueltas: ninguna corrida llega a 3, no hay fila de grupo
    expect(screen.queryByText(/valoró 3/)).not.toBeInTheDocument();
    expect(screen.getByText("Un disco para volver")).toBeInTheDocument();
  });

  it("colapsa 3 valoraciones de canción en una fila con el verbo de canciones (tier 3), distinto del de álbumes", () => {
    const songRating = (id: string, title: string): FeedEntry => ({
      kind: "rating",
      id,
      stars: "4.0",
      detailedScore: null,
      createdAt: "2026-08-04T00:00:00Z",
      target: { type: "recording", id: `rec-${id}`, title, artistName: null, coverThumbUrl: null },
      author,
    });
    renderWithIntl(
      <FeedActivityList entries={[songRating("s1", "Uno"), songRating("s2", "Dos"), songRating("s3", "Tres")]} />,
    );

    expect(screen.getByText(/valoró 3 canciones/)).toBeInTheDocument();
    expect(screen.queryByText(/valoró 3 discos/)).not.toBeInTheDocument();
  });

  it("el rastro propio (variant self) no muestra celda ni autor", () => {
    renderWithIntl(<FeedActivityList entries={[comment(), favorite()]} variant="self" />);

    expect(screen.queryByTestId("cover-thumb")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Fran" })).not.toBeInTheDocument();
    // el objetivo sigue enlazado
    expect(screen.getByRole("link", { name: "Currents" })).toBeInTheDocument();
  });

  it("no ofrece controles de acción, solo enlaces de navegación", () => {
    renderWithIntl(<FeedActivityList entries={[comment(), favorite()]} />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Fran" }).length).toBeGreaterThan(0);
  });

  describe("seguir a un usuario (tier 4, add-feed-kind-differentiation)", () => {
    it("una entrada suelta se muestra en una sola línea, sin celda de carátula", () => {
      renderWithIntl(<FeedActivityList entries={[follow()]} />);

      expect(screen.getByText(/siguió a/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Ana" })).toHaveAttribute("href", "/users/ana");
      expect(screen.queryByTestId("cover-thumb")).not.toBeInTheDocument();
    });

    it("en variant self omite el autor pero conserva a la persona seguida", () => {
      renderWithIntl(<FeedActivityList entries={[follow()]} variant="self" />);

      expect(screen.queryByRole("link", { name: "Fran" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Ana" })).toBeInTheDocument();
    });

    it("una corrida de 3 o más seguidas del mismo autor se pliega en una fila", () => {
      const runEntries = [
        follow({ id: "fo1", followedUser: { id: "u1", username: "uno", displayName: "Uno" } }),
        follow({ id: "fo2", followedUser: { id: "u2", username: "dos", displayName: "Dos" } }),
        follow({ id: "fo3", followedUser: { id: "u3", username: "tres", displayName: "Tres" } }),
      ];
      renderWithIntl(<FeedActivityList entries={runEntries} />);

      expect(screen.getByText(/siguió a 3 personas/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Uno" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Tres" })).toBeInTheDocument();
    });
  });

  describe("seguir a un artista (tier 4, add-artist-follow-feed-entry)", () => {
    it("una entrada suelta se muestra en una sola línea, sin celda de carátula", () => {
      renderWithIntl(<FeedActivityList entries={[followArtist()]} />);

      expect(screen.getByText(/empezó a seguir a/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Radiohead" })).toHaveAttribute("href", "/artist/art9");
      expect(screen.queryByTestId("cover-thumb")).not.toBeInTheDocument();
    });

    it("en variant self omite el autor pero conserva al artista seguido", () => {
      renderWithIntl(<FeedActivityList entries={[followArtist()]} variant="self" />);

      expect(screen.queryByRole("link", { name: "Fran" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Radiohead" })).toBeInTheDocument();
    });

    it("una corrida de 3 o más seguidas del mismo autor se pliega en una fila", () => {
      const runEntries = [
        followArtist({ id: "fa1", artist: { id: "a1", name: "Uno" } }),
        followArtist({ id: "fa2", artist: { id: "a2", name: "Dos" } }),
        followArtist({ id: "fa3", artist: { id: "a3", name: "Tres" } }),
      ];
      renderWithIntl(<FeedActivityList entries={runEntries} />);

      expect(screen.getByText(/empezó a seguir a 3 artistas/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Uno" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Tres" })).toBeInTheDocument();
    });

    it("no se mezcla con una corrida de 'seguir a un usuario' del mismo autor", () => {
      const runEntries = [
        follow({ id: "fo1", followedUser: { id: "u1", username: "uno", displayName: "Uno" } }),
        follow({ id: "fo2", followedUser: { id: "u2", username: "dos", displayName: "Dos" } }),
        follow({ id: "fo3", followedUser: { id: "u3", username: "tres", displayName: "Tres" } }),
        followArtist({ id: "fa1", artist: { id: "a1", name: "Cuatro" } }),
        followArtist({ id: "fa2", artist: { id: "a2", name: "Cinco" } }),
        followArtist({ id: "fa3", artist: { id: "a3", name: "Seis" } }),
      ];
      renderWithIntl(<FeedActivityList entries={runEntries} />);

      expect(screen.getByText(/siguió a 3 personas/)).toBeInTheDocument();
      expect(screen.getByText(/empezó a seguir a 3 artistas/)).toBeInTheDocument();
    });
  });

  describe("glifo por tipo (add-feed-kind-differentiation)", () => {
    it("cada tipo de entrada, salvo rating, muestra un ícono junto al verbo", () => {
      const { container } = renderWithIntl(
        <FeedActivityList entries={[comment(), favorite(), review({ title: null })]} />,
      );

      // 3 filas, 3 glifos (uno por MetaLine) — el de reseña se suma al de su rótulo.
      expect(container.querySelectorAll("svg").length).toBeGreaterThanOrEqual(3);
    });

    it("el rating no suma un glifo propio: sus estrellas ya cumplen ese rol", () => {
      const { container } = renderWithIntl(<FeedActivityList entries={[rating()]} />);

      // Cinco glifos de estrella y ningún ícono de tipo adicional.
      expect(container.querySelectorAll("svg")).toHaveLength(5);
    });
  });

  describe("avatar de iniciales del autor", () => {
    it("muestra la inicial del displayName, decorativo (no duplica el nombre para lector de pantalla)", () => {
      const { container } = renderWithIntl(<FeedActivityList entries={[comment()]} />);

      const avatar = container.querySelector('[aria-hidden="true"].rounded-full');
      expect(avatar).not.toBeNull();
      expect(avatar).toHaveTextContent("F"); // "Fran"
    });

    it("sin displayName, usa la inicial del username", () => {
      const { container } = renderWithIntl(
        <FeedActivityList
          entries={[comment({ author: { id: "u2", username: "eli", displayName: null } })]}
        />,
      );

      const avatar = container.querySelector('[aria-hidden="true"].rounded-full');
      expect(avatar).toHaveTextContent("E");
    });

    it("el color es determinístico: el mismo autor siempre cae en la misma variante", () => {
      const { container } = renderWithIntl(<FeedActivityList entries={[comment(), favorite()]} />);

      const avatars = container.querySelectorAll('[aria-hidden="true"].rounded-full');
      expect(avatars).toHaveLength(2); // mismo autor ("Fran") en ambas entradas
      expect(avatars[0]!.className).toBe(avatars[1]!.className);
    });

    it("nunca usa ámbar (reservado por la Regla de Rareza)", () => {
      const { container } = renderWithIntl(<FeedActivityList entries={[comment(), favorite()]} />);

      const avatar = container.querySelector('[aria-hidden="true"].rounded-full');
      expect(avatar!.className).not.toMatch(/amber|accent/);
    });

    it("no aparece en el rastro propio (variant self), donde ya se omite el autor", () => {
      const { container } = renderWithIntl(<FeedActivityList entries={[comment()]} variant="self" />);

      // El hito del riel (línea de tiempo) también es un círculo decorativo, pero no es avatar.
      expect(container.querySelector('[aria-hidden="true"].rounded-full:not([data-timeline-dot])')).toBeNull();
    });
  });

  describe("plegado de citas largas (clamp)", () => {
    const originalScrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight");

    afterEach(() => {
      if (originalScrollHeight) Object.defineProperty(HTMLElement.prototype, "scrollHeight", originalScrollHeight);
      vi.restoreAllMocks();
    });

    // jsdom no hace layout real — se simula desborde mockeando `scrollHeight`
    // (alto real) y `lineHeight` (umbral) para que `ProsePanel` decida plegar.
    function mockOverflow() {
      Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
        configurable: true,
        get: () => 400,
      });
      const original = window.getComputedStyle.bind(window);
      vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) => {
        const style = original(el, pseudo);
        Object.defineProperty(style, "lineHeight", { configurable: true, value: "20px" });
        return style;
      });
    }

    it("con `clamp`, una cita larga muestra el botón de expandir", () => {
      mockOverflow();
      renderWithIntl(<FeedActivityList entries={[comment()]} clamp />);

      expect(screen.getByRole("button", { name: "Ver más" })).toBeInTheDocument();
    });

    it("sin `clamp` (uso de Inicio vía ScrollablePreviewList), nunca muestra el botón — ni con la misma entrada que sí lo mostraría en /me/feed", () => {
      mockOverflow();
      renderWithIntl(<FeedActivityList entries={[comment()]} />);

      expect(screen.queryByRole("button", { name: "Ver más" })).not.toBeInTheDocument();
    });
  });

  describe("colección, wishlist, Caminos y fusión (expand-feed-coverage)", () => {
    const album = {
      type: "release-group" as const,
      id: "rg9",
      title: "Wish You Were Here",
      artistName: "Pink Floyd",
      artistId: "a9",
      coverThumbUrl: "https://cover/9.jpg",
    };

    it("un alta de colección abre con la carátula y muestra el formato, sin nota ni la audiencia ajena", () => {
      renderWithIntl(
        <FeedActivityList
          entries={[{ kind: "collection", id: "co1", format: "vinyl", audience: "followers", createdAt: "2026-08-05T00:00:00Z", target: album, author }]}
        />,
      );

      // La línea de metadato se arma con unidades indivisibles (MetaUnit), así que el texto queda repartido en varios
      // elementos: se compara el texto del contenedor de la línea.
      expect(
        screen.getByText((_, element) => element?.tagName === "SPAN" && element.className.includes("min-w-0") && (element.textContent ?? "").includes("Sumó a su colección · Vinilo")),
      ).toBeInTheDocument();
      // La audiencia que eligió otra persona no se muestra (refine-feed-page-phase1, D4).
      expect(screen.queryByText(/Seguidores/)).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Wish You Were Here" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Pink Floyd" })).toBeInTheDocument();
      expect(screen.getByTestId("cover-thumb")).toHaveAttribute("data-cover", "https://cover/9.jpg");
    });

    it("un alta en la wishlist sin formato dice 'cualquier formato'", () => {
      renderWithIntl(
        <FeedActivityList
          entries={[{ kind: "wanted", id: "w1", format: null, audience: "public", createdAt: "2026-08-05T00:00:00Z", target: album, author }]}
        />,
      );

      // La línea de metadato se arma con unidades indivisibles (MetaUnit), así que el texto queda repartido en varios
      // elementos: se compara el texto del contenedor de la línea.
      expect(
        screen.getByText((_, element) => element?.tagName === "SPAN" && element.className.includes("min-w-0") && (element.textContent ?? "").includes("Lo busca · cualquier formato")),
      ).toBeInTheDocument();
      expect(screen.queryByText(/Público/)).not.toBeInTheDocument();
    });

    it("el rastro propio sí muestra la audiencia", () => {
      renderWithIntl(
        <FeedActivityList
          variant="own"
          entries={[{ kind: "collection", id: "co2", format: "vinyl", audience: "followers", createdAt: "2026-08-05T00:00:00Z", target: album, author }]}
        />,
      );

      expect(
        screen.getByText((_, element) => element?.tagName === "SPAN" && element.className.includes("min-w-0") && (element.textContent ?? "").includes("Sumó a su colección · Vinilo · Seguidores")),
      ).toBeInTheDocument();
    });

    it("un Camino completado enlaza a su página de lectura y muestra la cantidad de discos", () => {
      renderWithIntl(
        <FeedActivityList
          entries={[
            {
              kind: "camino",
              id: "ca1",
              event: "completed",
              audience: "public",
              createdAt: "2026-08-05T00:00:00Z",
              camino: { id: "ca1", title: "Krautrock esencial", albumCount: 12 },
              author,
            },
          ]}
        />,
      );

      expect(screen.getByText(/Completó una lista · 12 discos/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Krautrock esencial" })).toHaveAttribute(
        "href",
        "/users/fran/caminos/ca1",
      );
    });

    it("el mismo Camino creado y completado en la página no repite la key", () => {
      const camino = { id: "ca1", title: "Krautrock esencial", albumCount: 0 };
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
      renderWithIntl(
        <FeedActivityList
          entries={[
            { kind: "camino", id: "ca1", event: "completed", audience: "public", createdAt: "2026-08-05T00:00:00Z", camino, author },
            { kind: "camino", id: "ca1", event: "created", audience: "public", createdAt: "2026-08-01T00:00:00Z", camino, author },
          ]}
        />,
      );

      expect(screen.getByText(/Armó una lista para completar/)).toBeInTheDocument();
      expect(screen.getByText(/Completó una lista/)).toBeInTheDocument();
      // React avisa por console.error ante keys repetidas.
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it("valoración, reseña y comentario contiguos se muestran en una sola fila", () => {
      const target = { type: "release-group" as const, id: "rg3", title: "In Rainbows", artistName: "Radiohead", coverThumbUrl: null };
      renderWithIntl(
        <FeedActivityList
          entries={[
            rating({ createdAt: "2026-08-05T00:00:03Z", target }),
            review({ createdAt: "2026-08-05T00:00:02Z", target }),
            comment({ createdAt: "2026-08-05T00:00:01Z", target }),
          ]}
        />,
      );

      expect(screen.getByText(/Valoró, reseñó y comentó/)).toBeInTheDocument();
      expect(screen.getAllByRole("link", { name: "In Rainbows" })).toHaveLength(1);
      expect(screen.getByText(scoreChipText("87/100"))).toBeInTheDocument();
      expect(screen.getByText("Un disco para volver")).toBeInTheDocument();
      expect(screen.getByText("Cada vez que lo vuelvo a poner encuentro algo nuevo.")).toBeInTheDocument();
      expect(screen.getAllByTestId("cover-thumb")).toHaveLength(1);
    });
  });

  describe("pestaña 'Tú' y línea de metadato (redesign-activity-page)", () => {
    it("variant=own abre cada fila con la celda de carátula, como 'feed', pero sin autor", () => {
      renderWithIntl(<FeedActivityList entries={[comment(), rating()]} variant="own" />);

      expect(screen.getAllByTestId("cover-thumb")).toHaveLength(2);
      expect(screen.queryByRole("link", { name: "Fran" })).not.toBeInTheDocument();
      expect(document.querySelector("[data-timeline-dot]")).toBeNull();
    });

    it("en el rastro propio la nota va en su propia línea, fuera de la línea del título", () => {
      renderWithIntl(<FeedActivityList entries={[rating()]} variant="self" />);

      const titleLink = screen.getByRole("link", { name: "In Rainbows" });
      const score = screen.getByText(scoreChipText("87/100"));
      // La línea del título es el contenedor flex que agrupa título y reacción; la nota ya no vive ahí.
      expect(titleLink.closest("div.flex")?.contains(score)).toBe(false);
    });

    it("ninguna unidad de la línea de metadato termina en '·'", () => {
      const { container } = renderWithIntl(
        <FeedActivityList entries={[comment(), favorite(), follow(), review()]} />,
      );

      const units = [...container.querySelectorAll("[data-meta-unit], span.whitespace-nowrap")];
      expect(units.length).toBeGreaterThan(0);
      for (const unit of units) {
        expect(unit.textContent?.trimEnd().endsWith("·")).toBe(false);
      }
    });

    it("el ícono del tipo comparte unidad con su verbo", () => {
      const { container } = renderWithIntl(<FeedActivityList entries={[review()]} />);

      const icon = container.querySelector("span[aria-hidden='true'].translate-y-px");
      const unit = icon?.closest("[data-meta-unit]");
      expect(unit?.textContent).toContain("Reseñó");
    });
  });

  describe("bloques de fecha y tarjeta de reseña (redesign-activity-page, fase 2)", () => {
    it("con dateSections intercala el encabezado del bloque, fuera de los elementos de la lista", () => {
      renderWithIntl(<FeedActivityList entries={[comment(), rating()]} dateSections />);

      const heading = screen.getByRole("heading", { level: 3, name: "Antes" });
      expect(heading.closest("li")).not.toHaveAttribute("role");
      // Las dos entradas de agosto caen en el mismo bloque: un solo encabezado.
      expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(1);
    });

    it("sin dateSections no hay encabezados (/me/feed e Inicio)", () => {
      renderWithIntl(<FeedActivityList entries={[comment(), rating()]} />);

      expect(screen.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
    });

    it("con reviewCard la reseña es una tarjeta con titular, extracto plegado y 'Leer reseña'", () => {
      renderWithIntl(<FeedActivityList entries={[review()]} reviewCard />);

      expect(screen.getByText("Un disco para volver")).toBeInTheDocument();
      expect(screen.getByText(/La producción respira/)).toHaveClass("line-clamp-4");
      expect(screen.getByRole("link", { name: "Leer reseña" }).getAttribute("href")).toMatch(/^\/review\/.*rev1/);
    });

    it("en una opinión fusionada, las estrellas van dentro de la tarjeta de la reseña", () => {
      const { container } = renderWithIntl(
        <FeedActivityList
          entries={[
            review({ createdAt: "2026-08-04T00:00:01Z", target: { ...ratingTarget() } }),
            rating(),
          ]}
          reviewCard
        />,
      );

      const card = screen.getByRole("link", { name: "Leer reseña" }).parentElement!;
      expect(card).toHaveTextContent("87/100");
      expect(container.querySelectorAll("li")).toHaveLength(1);
    });

    it("sin reviewCard la reseña conserva la cita con borde petróleo", () => {
      const { container } = renderWithIntl(<FeedActivityList entries={[review()]} />);

      expect(screen.queryByRole("link", { name: "Leer reseña" })).not.toBeInTheDocument();
      expect(container.querySelector("p.border-petrol")).not.toBeNull();
    });
  });
});

describe("etiqueta de una corrida mixta de valoraciones (group-mixed-feed-runs)", () => {
  let n = 0;
  const rated = (type: "release-group" | "recording" | "artist", title: string): FeedEntry => {
    n += 1;
    return rating({
      id: `mix${n}`,
      createdAt: `2026-08-0${9 - n}T00:00:00Z`,
      detailedScore: null,
      target: { type, id: `t${n}`, title, artistName: type === "artist" ? null : "Tame Impala", coverThumbUrl: null },
    });
  };

  it("desglosa por tipo, de mayor a menor: 'valoró 2 canciones y 1 disco'", () => {
    n = 0;
    renderWithIntl(
      <FeedActivityList entries={[rated("recording", "Nangs"), rated("recording", "Morning Rain"), rated("release-group", "Currents")]} />,
    );

    expect(screen.getByText(/valoró 2 canciones y 1 disco/)).toBeInTheDocument();
    for (const title of ["Nangs", "Morning Rain", "Currents"]) {
      expect(screen.getByRole("link", { name: title })).toBeInTheDocument();
    }
  });

  it("una corrida de artistas se rotula como artistas, no como canciones", () => {
    n = 0;
    renderWithIntl(
      <FeedActivityList entries={[rated("artist", "Björk"), rated("artist", "Radiohead"), rated("artist", "Portishead")]} />,
    );

    expect(screen.getByText(/valoró 3 artistas/)).toBeInTheDocument();
    expect(screen.queryByText(/canciones/)).not.toBeInTheDocument();
  });

  it("con un solo tipo conserva la etiqueta de siempre", () => {
    n = 0;
    renderWithIntl(
      <FeedActivityList
        entries={[rated("release-group", "A"), rated("release-group", "B"), rated("release-group", "C")]}
      />,
    );

    expect(screen.getByText(/valoró 3 discos/)).toBeInTheDocument();
  });

  it("en inglés usa la conjunción del idioma: 'rated 2 songs and 1 album'", () => {
    n = 0;
    renderWithIntl(
      <FeedActivityList entries={[rated("recording", "Nangs"), rated("release-group", "Currents"), rated("recording", "Eventually")]} />,
      "en",
    );

    expect(screen.getByText(/rated 2 songs and 1 album/)).toBeInTheDocument();
  });

  it("tres tipos se unen con coma y conjunción", () => {
    n = 0;
    renderWithIntl(
      <FeedActivityList entries={[rated("recording", "Nangs"), rated("release-group", "Currents"), rated("artist", "Björk")]} />,
    );

    expect(screen.getByText(/valoró 1 disco, 1 canción y 1 artista/)).toBeInTheDocument();
  });
});

function ratingTarget() {
  return {
    type: "release-group" as const,
    id: "rg3",
    title: "In Rainbows",
    artistName: "Radiohead",
    coverThumbUrl: null,
  };
}

describe("fila por persona, disco y día (redesign-feed-entries)", () => {
  const disc = { type: "release-group" as const, id: "rg-day", title: "Short n' Sweet", artistName: "Sabrina Carpenter", coverThumbUrl: null };
  const sameDay = [
    rating({ id: "d-ra", target: disc, createdAt: "2026-08-03T20:00:00Z" }),
    { kind: "favorite", id: "d-fa", targetType: "release-group", audience: "public", createdAt: "2026-08-03T19:00:00Z", target: { id: disc.id, title: disc.title, artistName: disc.artistName, coverThumbUrl: null }, author } as FeedEntry,
    listen({ id: "d-li", target: { ...disc, subtitle: null }, createdAt: "2026-08-03T18:00:00Z" }),
    review({ id: "d-rv", target: disc, title: "Discazo", createdAt: "2026-08-03T17:00:00Z" }),
  ];

  it("muestra una fila con chips de acción y la reseña debajo", () => {
    renderWithIntl(<FeedActivityList entries={sameDay} />);
    expect(screen.getAllByRole("link", { name: "Short n' Sweet" })).toHaveLength(1);
    const chips = within(screen.getByRole("list", { name: "Lo que hizo con el disco" })).getAllByRole("listitem");
    expect(chips.map((chip) => chip.textContent)).toEqual(["★ 87/100", "Favorito", "Primera escucha"]);
    expect(chips[0]).toHaveAccessibleName(/87 de 100/);
    expect(screen.getByText("Discazo")).toBeInTheDocument();
  });

  it("el rastro propio no se funde por disco y día", () => {
    renderWithIntl(<FeedActivityList entries={sameDay} variant="own" />);
    expect(screen.queryByRole("list", { name: "Lo que hizo con el disco" })).not.toBeInTheDocument();
  });
});

describe("filas por peso de /activity (redesign-activity-phase2)", () => {
  const rated = (i: number, overrides: Partial<Extract<FeedEntry, { kind: "rating" }>> = {}): FeedEntry =>
    rating({
      id: `w${i}`,
      createdAt: `2026-08-0${9 - i}T00:00:00Z`,
      detailedScore: null,
      stars: "4.0",
      target: { type: "release-group", id: `rgw${i}`, title: `Disco ${i}`, artistName: "Radiohead", coverThumbUrl: `https://cover/w${i}.jpg` },
      ...overrides,
    });

  it("con weighted, una corrida de valoraciones es un estante de carátulas con la nota compacta", () => {
    renderWithIntl(
      <FeedActivityList
        weighted
        entries={[rated(1, { detailedScore: 86, stars: "4.5" }), rated(2), rated(3), rated(4, { stars: "3.5" })]}
      />,
    );

    expect(screen.getByText(/valoró 4 discos/)).toBeInTheDocument();
    const shelf = screen.getByRole("link", { name: "Disco 1" }).closest("ul")!;
    expect(within(shelf).getAllByRole("listitem")).toHaveLength(4);
    expect(within(shelf).getAllByTestId("cover-thumb")[0]).toHaveAttribute("data-cover", "https://cover/w1.jpg");
    expect(within(shelf).getByText((_, el) => el?.getAttribute("aria-hidden") === "true" && el.textContent === "★ 86/100")).toBeInTheDocument();
    expect(within(shelf).getByText((_, el) => el?.getAttribute("aria-hidden") === "true" && el.textContent === "★ 3,5")).toBeInTheDocument();
    // La nota completa queda para lectores de pantalla.
    expect(within(shelf).getByText("4,5 de 5 estrellas, 86 de 100")).toHaveClass("sr-only");
    // Ya no es una fila subordinada indentada.
    expect(screen.getByText(/valoró 4 discos/).closest("li")).not.toHaveClass("pl-14");
  });

  it("con más de 4 elementos el estante muestra 4 y 'y N más' hacia el perfil", () => {
    renderWithIntl(<FeedActivityList weighted entries={[1, 2, 3, 4, 5, 6].map((i) => rated(i))} />);

    expect(screen.getByRole("link", { name: "Disco 4" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Disco 5" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "y 2 más" })).toHaveAttribute("href", "/users/fran");
  });

  it("un elemento sin carátula usa el disco de reserva", () => {
    renderWithIntl(
      <FeedActivityList
        weighted
        entries={[rated(1), rated(2), rated(3, { target: { type: "recording", id: "rec3", title: "Canción", artistName: null, coverThumbUrl: null } })]}
      />,
    );

    const thumbs = screen.getAllByTestId("cover-thumb");
    expect(thumbs).toHaveLength(3);
    expect(thumbs[2]).toHaveAttribute("data-cover", "");
  });

  it("las corridas de seguir conservan la línea de texto", () => {
    renderWithIntl(
      <FeedActivityList
        weighted
        entries={[
          follow({ id: "fo1", followedUser: { id: "u1", username: "uno", displayName: "Uno" } }),
          follow({ id: "fo2", followedUser: { id: "u2", username: "dos", displayName: "Dos" } }),
          follow({ id: "fo3", followedUser: { id: "u3", username: "tres", displayName: "Tres" } }),
        ]}
      />,
    );

    expect(screen.getByText(/siguió a 3 personas/)).toBeInTheDocument();
    expect(screen.queryByTestId("cover-thumb")).not.toBeInTheDocument();
  });

  it("sin weighted la corrida sigue siendo una línea de texto (/me/feed)", () => {
    renderWithIntl(<FeedActivityList entries={[rated(1), rated(2), rated(3)]} />);

    expect(screen.getAllByText("4,0").length).toBeGreaterThan(0);
    expect(screen.queryByTestId("cover-thumb")).not.toBeInTheDocument();
  });

  it("la reseña lleva la celda grande y la tarjeta de lectura; la valoración, la celda de siempre", () => {
    const { container } = renderWithIntl(
      <FeedActivityList weighted reviewCard entries={[review(), rating({ createdAt: "2026-07-01T00:00:00Z" })]} />,
    );

    expect(screen.getByText("Un disco para volver")).toHaveClass("text-xl");
    expect(screen.getByText(/La producción respira/)).toHaveClass("text-base", "line-clamp-4");
    const [reviewCell, ratingCell] = [...container.querySelectorAll("[data-testid='cover-thumb']")];
    expect(reviewCell).toHaveAttribute("data-class", expect.stringContaining("sm:size-24"));
    expect(ratingCell).toHaveAttribute("data-class", expect.stringContaining("sm:size-12"));
  });

  it("los comentarios van a 16 px y el metadato a 13 px solo con weighted", () => {
    const { unmount } = renderWithIntl(<FeedActivityList weighted entries={[comment()]} />);
    expect(screen.getByText(/Cada vez que lo vuelvo/)).toHaveClass("text-base");
    expect(screen.getByRole("link", { name: "Fran" }).closest("span.font-data")).toHaveClass("text-[13px]");
    unmount();

    renderWithIntl(<FeedActivityList entries={[comment()]} />);
    expect(screen.getByText(/Cada vez que lo vuelvo/)).toHaveClass("text-sm");
    expect(screen.getByRole("link", { name: "Fran" }).closest("span.font-data")).toHaveClass("text-xs");
  });

  it("los encabezados de bloque de fecha suben a 12 px con weighted", () => {
    renderWithIntl(<FeedActivityList weighted dateSections entries={[comment()]} />);

    expect(screen.getByRole("heading", { level: 3, name: "Antes" })).toHaveClass("text-xs");
  });
});

describe("bloques intercalados (redesign-activity-phase3)", () => {
  const many = (n: number): FeedEntry[] =>
    Array.from({ length: n }, (_, i) =>
      comment({
        id: `ic${i}`,
        body: `Comentario ${i}`,
        createdAt: `2026-08-${String(20 - i).padStart(2, "0")}T00:00:00Z`,
        target: { type: "release-group", id: `rgi${i}`, title: `Disco ${i}`, artistName: null, coverThumbUrl: null },
      }),
    );
  const blocks = [{ key: "strip", after: 4, node: <p>TIRA</p> }];

  it("intercala el bloque después de la cuarta fila, oculto desde lg", () => {
    const { container } = renderWithIntl(<FeedActivityList entries={many(6)} interludes={blocks} />);

    const items = [...container.querySelectorAll(":scope > ul > li")];
    expect(items).toHaveLength(7);
    expect(items[4]).toHaveTextContent("TIRA");
    expect(items[4]).not.toHaveAttribute("role");
    expect(items[4]).toHaveClass("lg:hidden");
  });

  it("con menos filas, el bloque va al final", () => {
    const { container } = renderWithIntl(<FeedActivityList entries={many(2)} interludes={blocks} />);

    const items = [...container.querySelectorAll(":scope > ul > li")];
    expect(items.at(-1)).toHaveTextContent("TIRA");
  });

  it("los encabezados de bloque de fecha no cuentan como filas", () => {
    const { container } = renderWithIntl(<FeedActivityList entries={many(6)} interludes={blocks} dateSections />);

    const rows = [...container.querySelectorAll(":scope > ul > li")];
    const strip = rows.findIndex((li) => li.textContent === "TIRA");
    const before = rows.slice(0, strip).filter((li) => !li.querySelector("h3"));
    expect(before).toHaveLength(4);
  });

  it("sin interludes no agrega nada", () => {
    const { container } = renderWithIntl(<FeedActivityList entries={many(6)} />);

    expect(container.querySelectorAll(":scope > ul > li")).toHaveLength(6);
  });
});

describe("Láminas, torneos en vivo y ligas (add-games-to-activity)", () => {
  const tier: FeedEntry = {
    kind: "list",
    id: "00000000-0000-4000-8000-0000000000e1",
    event: "created",
    audience: "private",
    createdAt: "2026-08-03T20:00:00Z",
    list: { id: "00000000-0000-4000-8000-0000000000e1", title: "Mis años 70", entityType: "release-group", lamina: true, laminaKind: "tier" },
    author,
  };
  const game = (type: "live" | "league"): FeedEntry => ({
    kind: "game",
    id: `00000000-0000-4000-8000-00000000000${type === "live" ? "a" : "b"}`,
    createdAt: "2026-08-02T20:00:00Z",
    game: { type, title: type === "live" ? "Copa de discos" : "Liga de canciones", entityType: "release-group" },
    author,
  });

  it("nombra el tipo de Lámina; en el rastro propio dice que se armó y muestra la audiencia", () => {
    const { unmount } = renderWithIntl(<FeedActivityList entries={[tier]} />);
    expect(screen.getByText(/Publicó una tier list/)).toBeInTheDocument();
    unmount();

    renderWithIntl(<FeedActivityList entries={[tier]} variant="own" />);
    expect(screen.getByText(/Armó una tier list/)).toBeInTheDocument();
    expect(screen.getByText("Privado", { exact: false })).toBeInTheDocument();
  });

  it("un cuadro terminado dice a quién coronó, en el feed y en el rastro propio", () => {
    const bracket: FeedEntry = {
      ...tier,
      id: "00000000-0000-4000-8000-0000000000e2",
      event: "completed",
      audience: "public",
      list: { id: "00000000-0000-4000-8000-0000000000e2", title: "Mis discos", entityType: "release-group", lamina: true, laminaKind: "bracket", champion: "The Wall" },
    };
    const { unmount } = renderWithIntl(<FeedActivityList entries={[bracket]} />);
    // jsdom no mide: basta con que un nombre libre nunca quede en un `nowrap`, que ensanchaba la página en el teléfono.
    expect(screen.getByText(/Coronó a The Wall campeón de un cuadro/).closest(".whitespace-nowrap")).toBeNull();
    expect(screen.getByRole("link", { name: "Mis discos" })).toBeInTheDocument();
    unmount();

    renderWithIntl(<FeedActivityList entries={[bracket]} variant="own" />);
    expect(screen.getByText(/Coronó a The Wall campeón de un cuadro/)).toBeInTheDocument();
  });

  it("un torneo en vivo y una liga enlazan a su página", () => {
    renderWithIntl(<FeedActivityList entries={[game("live"), game("league")]} />);

    expect(screen.getByText(/Abrió un torneo en vivo/)).toBeInTheDocument();
    expect(screen.getByText(/Empezó una liga/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Copa de discos" })).toHaveAttribute("href", expect.stringContaining("/live/"));
    expect(screen.getByRole("link", { name: "Liga de canciones" })).toHaveAttribute("href", expect.stringContaining("/leagues/"));
  });
});
