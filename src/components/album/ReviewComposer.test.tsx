import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl, withIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import { ReviewComposer, revealReviewComposer } from "./ReviewComposer";
import type { Review } from "@/lib/api/schemas/social";

const mocks = vi.hoisted(() => ({
  saveReview: vi.fn(),
  updateReview: vi.fn(),
  deleteReview: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/lib/api/social", () => ({
  saveReview: mocks.saveReview,
  updateReview: mocks.updateReview,
  deleteReview: mocks.deleteReview,
}));

const social = catalogEs.social;
const reviews = catalogEs.album.reviews;

/** Sin reseña propia el formulario empieza plegado (refine-album-page-phase3): se abre con la invitación. */
function openComposer() {
  fireEvent.click(screen.getByRole("button", { name: reviews.writeAction }));
}
const RG = "00000000-0000-4000-8000-0000000000a1";

const ownReview: Review = {
  id: "00000000-0000-4000-8000-0000000000b1",
  user: { id: "me", username: "me", displayName: "Me" },
  title: "Mi título",
  body: "Mi reseña anterior",
  language: null,
  languageSource: "auto" as const,
  rating: { stars: 4, detailedScore: null },
  createdAt: "2026-02-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/");
  Element.prototype.scrollIntoView = vi.fn();
});

describe("ReviewComposer", () => {
  it("al llegar con #your-review abre la reseña propia en edición, se desplaza y enfoca el cuerpo", () => {
    window.history.replaceState(null, "", "/album/x/reviews#your-review");
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={ownReview} />);
    const body = screen.getByLabelText(social.reviewBodyLabel);
    expect(body).toHaveFocus();
    expect(body).toHaveValue("Mi reseña anterior");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("sin reseña propia ni hash empieza plegado tras la invitación, sin desplazarse", () => {
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={null} />);
    expect(screen.getByText(reviews.invite)).toBeInTheDocument();
    expect(screen.queryByLabelText(social.reviewBodyLabel)).not.toBeInTheDocument();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it("la invitación abre el formulario con el foco en el cuerpo, y Cancelar lo vuelve a plegar", () => {
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={null} />);
    openComposer();
    expect(screen.getByLabelText(social.reviewBodyLabel)).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: social.cancel }));
    expect(screen.queryByLabelText(social.reviewBodyLabel)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: reviews.writeAction })).toBeInTheDocument();
  });

  it("sin reseña propia, revealReviewComposer abre el formulario plegado", () => {
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={null} />);
    act(() => {
      expect(revealReviewComposer()).toBe(true);
    });
    expect(screen.getByLabelText(social.reviewBodyLabel)).toHaveFocus();
  });

  it("ya montado, revealReviewComposer lo muestra sin navegar y fija el hash", () => {
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={ownReview} />);
    expect(screen.queryByLabelText(social.reviewBodyLabel)).not.toBeInTheDocument();
    let handled = false;
    act(() => {
      handled = revealReviewComposer();
    });
    expect(handled).toBe(true);
    expect(window.location.hash).toBe("#your-review");
    expect(screen.getByLabelText(social.reviewBodyLabel)).toHaveFocus();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("sin editor montado, revealReviewComposer deja navegar al enlace", () => {
    expect(revealReviewComposer()).toBe(false);
    expect(window.location.hash).toBe("");
  });

  it("sin sesión ofrece iniciar sesión y no muestra editor", () => {
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated={false} ownStars={0} ownReview={null} />);
    expect(screen.getByRole("link", { name: social.loginToReview })).toHaveAttribute("href", "/auth/login");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("pide estrellas cuando el usuario no valoró el álbum", () => {
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={0} ownReview={null} />);
    openComposer();
    expect(screen.getByText(social.starsLabel)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: social.reviewSubmit })).toBeDisabled();
  });

  it("no pide estrellas cuando el usuario ya valoró el álbum y publica con título opcional", async () => {
    const user = userEvent.setup();
    mocks.saveReview.mockResolvedValue({ ...ownReview, body: "Un texto nuevo" });
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={null} />);
    openComposer();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(social.reviewTitleLabel), "Mi título");
    await user.type(screen.getByLabelText(social.reviewBodyLabel), "Un texto nuevo");
    await user.click(screen.getByRole("button", { name: social.reviewSubmit }));

    expect(mocks.saveReview).toHaveBeenCalledWith("release-group", RG, { body: "Un texto nuevo", title: "Mi título", language: "auto" });
    expect(await screen.findByText("Un texto nuevo")).toBeInTheDocument();
    expect(mocks.refresh).toHaveBeenCalled();
    // Publicar por primera vez ofrece compartir, en un aviso y no en un diálogo.
    expect(screen.getByText("Tu reseña está publicada.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("sin valoración previa elige estrellas con el control de estrellas y las envía", async () => {
    const user = userEvent.setup();
    mocks.saveReview.mockResolvedValue({ ...ownReview, body: "Un texto nuevo" });
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={0} ownReview={null} />);
    openComposer();

    // El control de estrellas ofrece diez radios (½…5), como el panel del álbum.
    expect(screen.getAllByRole("radio")).toHaveLength(10);
    expect(screen.getByRole("button", { name: social.reviewSubmit })).toBeDisabled();

    await user.type(screen.getByLabelText(social.reviewBodyLabel), "Un texto nuevo");
    await user.click(screen.getByRole("radio", { name: "4,5 estrellas" }));
    expect(screen.getByRole("button", { name: social.reviewSubmit })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: social.reviewSubmit }));

    expect(mocks.saveReview).toHaveBeenCalledWith("release-group", RG, {
      body: "Un texto nuevo",
      title: null,
      language: "auto",
      stars: 4.5,
    });
  });

  it("muestra la reseña propia y permite editarla", async () => {
    const user = userEvent.setup();
    mocks.updateReview.mockResolvedValue({ ...ownReview, body: "Texto corregido" });
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={ownReview} />);
    expect(screen.getByText("Mi reseña anterior")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: social.edit }));
    const body = screen.getByLabelText(social.reviewBodyLabel);
    await user.clear(body);
    await user.type(body, "Texto corregido");
    await user.click(screen.getByRole("button", { name: social.reviewUpdate }));

    expect(mocks.updateReview).toHaveBeenCalledWith(ownReview.id, { body: "Texto corregido", title: "Mi título", language: "auto" });
    expect(await screen.findByText("Texto corregido")).toBeInTheDocument();
    expect(screen.queryByText("Tu reseña está publicada.")).not.toBeInTheDocument();
  });

  it("al editar repone el idioma elegido por su autor y permite volver a la detección (add-content-language)", async () => {
    const user = userEvent.setup();
    const chosen = { ...ownReview, language: "gl", languageSource: "author" as const };
    mocks.updateReview.mockResolvedValue({ ...chosen, language: "es", languageSource: "auto" });
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={chosen} />);
    expect(screen.getByText("Mi reseña anterior")).toHaveAttribute("lang", "gl");
    await user.click(screen.getByRole("button", { name: social.edit }));

    const select = screen.getByLabelText(social.reviewLanguageLabel);
    expect(select).toHaveValue("gl");
    await user.selectOptions(select, social.reviewLanguageAuto);
    await user.click(screen.getByRole("button", { name: social.reviewUpdate }));

    expect(mocks.updateReview).toHaveBeenCalledWith(ownReview.id, expect.objectContaining({ language: "auto" }));
  });

  it("un idioma detectado por el sistema no se muestra como elegido", async () => {
    renderWithIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={{ ...ownReview, language: "es" }} />);
    await userEvent.click(screen.getByRole("button", { name: social.edit }));
    expect(screen.getByLabelText(social.reviewLanguageLabel)).toHaveValue("auto");
  });

  // openspec: fix-review-rating-sync (D2). `router.refresh()` entrega `ownStars` nuevo pero el
  // estado local `stars` sigue vivo: no debe enviarse cuando ya hay una valoración vigente.
  it("no pisa la valoración creada en el panel después de elegir estrellas aquí", async () => {
    const user = userEvent.setup();
    mocks.saveReview.mockResolvedValue({ ...ownReview, body: "Un texto nuevo" });
    const { rerender } = renderWithIntl(
      <ReviewComposer releaseGroupId={RG} authenticated ownStars={0} ownReview={null} />,
    );
    openComposer();
    await user.type(screen.getByLabelText(social.reviewBodyLabel), "Un texto nuevo");
    await user.click(screen.getByRole("radio", { name: "3,0 estrellas" }));

    // El usuario valora 5★ en el panel y la página se refresca con la valoración vigente.
    rerender(withIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={5} ownReview={null} />));
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: social.reviewSubmit }));

    expect(mocks.saveReview).toHaveBeenCalledWith("release-group", RG, { body: "Un texto nuevo", title: null, language: "auto" });
  });

  it("si la valoración se borra, el selector reaparece y publicar exige elegir estrellas", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithIntl(
      <ReviewComposer releaseGroupId={RG} authenticated ownStars={4} ownReview={null} />,
    );
    openComposer();
    await user.type(screen.getByLabelText(social.reviewBodyLabel), "Un texto nuevo");
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: social.reviewSubmit })).toBeEnabled();

    rerender(withIntl(<ReviewComposer releaseGroupId={RG} authenticated ownStars={0} ownReview={null} />));
    expect(screen.getAllByRole("radio")).toHaveLength(10);
    expect(screen.getByRole("button", { name: social.reviewSubmit })).toBeDisabled();
  });
});
