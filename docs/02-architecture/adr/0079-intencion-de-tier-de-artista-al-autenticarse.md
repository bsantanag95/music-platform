# ADR 0079: Intención de tier de un artista al autenticarse

**Estado:** Aceptada (2026-12-09, `add-artist-community-tiers`). Amplía los ADR 0052, 0055 y 0076 sin reescribirlos.

## Contexto

La página pública de un artista suma un estante de tier lists de la gente y una vista «Tier» de la comunidad, las dos con «Arma la tuya». Con
sesión, el botón crea la tier list propia en un toque desde esa discografía. Sin sesión, la invitación lleva al registro. Hasta ahora no había
forma de volver al artista después de autenticarse: las intenciones existentes llevan a otra Lámina (`lamina`), al modo de valorar la discografía
propia (`discography`), al año propio (`year`) o a comentar (`comment`). El ADR 0076 pide que una quinta forma se sume igual que las anteriores,
con su ADR.

## Decisión

Una **quinta forma** de `BuildIntent`, `{ kind: "tier", artistId }`, con las mismas garantías:

- El registro, el login y `GET /api/auth/google/start` aceptan `tier=<uuid>`. Un valor que no es un identificador válido se descarta, y el flujo
  sigue sin intención.
- El destino lo arma el código con `artistHref` (el segmento solo con el id, sin slug, porque el retorno no conoce el nombre) más `#tier-lists`: el estante de tier lists del artista. Ahí la persona, ya autenticada, ve
  «Arma la tuya» de un toque (o «Ver la tuya» si ya tiene una). La ruta del artista redirige a su dirección canónica y el fragmento se conserva.
- **El retorno no crea la tier list.** Crearla al volver sería escribir como efecto de una navegación (un GET). Además, una persona que ya tenía
  una tier list de ese artista terminaría con un duplicado.
- Prioridad cuando llegan varias: Lámina, discografía, año, tier y por último comentar. La de tier va antes que la de comentar porque es más
  específica de lo que la persona quería hacer.
- En Google viaja en el estado del flujo y se revalida al volver, como las otras. Manda sobre `onboarded_at` nula, como las demás.

## Alternativas descartadas

- **Reusar `discography`:** su destino es el modo de valorar la discografía propia (`?valorar=1`), no la tier list. Cambiarlo rompería el flujo de
  la Lámina de discografía.
- **Crear la tier list al volver:** el efecto secundario en un GET y los duplicados ya descritos.
- **`?next=/artist/...` genérico:** misma razón que en el ADR 0076. Un retorno abierto obligaría a validar rutas arbitrarias.

## Consecuencias

- `BuildIntent` tiene cinco formas. Una sexta se suma igual, con su ADR o una ampliación de este.
- El estante lleva el ancla `tier-lists` (`ARTIST_TIER_LISTS_ANCHOR` en `src/lib/laminas/intent.ts`). Si cambia el ancla, cambia el destino de
  la intención en el mismo lugar.
