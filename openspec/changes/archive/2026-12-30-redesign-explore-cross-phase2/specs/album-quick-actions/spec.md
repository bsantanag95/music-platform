## MODIFIED Requirements

### Requirement: Menú unificado en Explorar

La tarjeta de álbum de Explorar SHALL usar el menú de acciones del disco en lugar de su menú
anterior, y SHALL conservar en él las acciones que el menú común no tiene: "Ver en listas" y las
acciones de colección "Lo busco" y "Ya la tengo", con el mismo comportamiento que antes.

#### Scenario: Colección desde Explorar

- **WHEN** una persona abre "…" en una tarjeta de Explorar y elige "Lo busco"
- **THEN** el disco se agrega a sus deseados, como con el menú anterior

#### Scenario: Favorito con estado

- **WHEN** una persona abre "…" en una tarjeta de un disco que ya es favorito
- **THEN** Favorito aparece activado, a diferencia del menú anterior

#### Scenario: Rankings de la comunidad

- **WHEN** una persona abre "…" en un disco de la pestaña Álbumes o Mejor valorados de `/explore`
- **THEN** ve el mismo menú de acciones que en las demás tarjetas de álbum de Explorar, y abrirlo no navega a la página del disco
