# lamina-publish-step Specification

## Purpose
El cierre de los editores de Lámina (Top N y tier list): elegir quién la ve y publicar; recién después, ver la página y compartir.
## Requirements
### Requirement: Cierre del editor de una Lámina

Los editores de tier list y de Top N (`/me/cards/<id>`) SHALL cerrar con un bloque «¿Lista?», al final del editor (antes de eliminar la Lámina),
con la elección de quién la ve (Pública, Seguidores, Solo yo; elegida de inicio la audiencia actual) y un botón «Publicar», que dice
«Terminar» si se elige Solo yo. Al tocarlo SHALL guardarse la audiencia elegida y el bloque SHALL pasar a un estado terminado que diga quién
la ve y ofrezca «Ver página», «Compartir» y cambiar quién la ve. El encabezado del editor SHALL NOT mostrar «Ver página» ni «Compartir», y el
editor SHALL NOT tener otro control de audiencia aparte del bloque. El botón SHALL estar desactivado, con un aviso, mientras la tier list no
tenga nada ubicado en un nivel o el Top N no tenga ítems.

#### Scenario: Publicar una tier list

- **WHEN** el dueño ubica discos en su tier list privada, elige «Pública» en el bloque «¿Lista?» y toca «Publicar»
- **THEN** la tier list queda pública y el bloque dice que está publicada, con «Ver página» y «Compartir»

#### Scenario: Terminar sin publicar

- **WHEN** el dueño deja «Solo yo» y toca «Terminar»
- **THEN** la audiencia no cambia y el bloque dice que solo él la ve, con «Ver página» y «Compartir»

#### Scenario: Compartir no aparece mientras se arma

- **WHEN** el dueño abre el editor de una Lámina
- **THEN** no ve «Compartir» ni «Ver página» hasta tocar «Publicar» o «Terminar»

#### Scenario: Nada ubicado

- **WHEN** una tier list tiene todos sus discos en la bandeja
- **THEN** el botón «Publicar» está desactivado y un aviso pide ubicar al menos uno

#### Scenario: Cambiar quién la ve

- **WHEN** el dueño, ya publicada, toca «Cambiar quién la ve»
- **THEN** vuelve a ver la elección con la audiencia actual y el botón

