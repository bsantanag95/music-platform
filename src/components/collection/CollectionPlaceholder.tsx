// Marcador de la colección mientras se lee el modo guardado: unos bloques neutros del alto de una repisa, sin fichas ni texto, para no
// pintar la Vitrina y saltar después al modo de la persona. Lo comparten la página propia, la del perfil y la
// previsualización del perfil.
export function CollectionPlaceholder() {
  return (
    <div aria-hidden data-testid="collection-placeholder" className="flex flex-col gap-6">
      {Array.from({ length: 2 }, (_, index) => (
        <div key={index} className="h-48 rounded-lg sm:h-72 bg-ink-surface motion-safe:animate-pulse" />
      ))}
    </div>
  );
}
