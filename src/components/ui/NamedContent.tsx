import type { ReactNode } from "react";

/**
 * Contenido de un botón o enlace cuyo nombre accesible no es su texto tal cual («Votar por Título» sobre una tarjeta con título, artista y
 * porcentaje). El nombre va como texto oculto y lo que se ve, fuera del árbol accesible: así el lector de pantalla oye una frase y no los
 * fragmentos sueltos. `name` tiene que incluir el texto principal que se ve, para que quien maneja la página con la voz pueda decirlo
 * (WCAG 2.5.3); si basta el texto visible, no hace falta este componente.
 */
export function NamedContent({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <span className="sr-only">{name}</span>
      <span aria-hidden="true" className="contents">
        {children}
      </span>
    </>
  );
}
