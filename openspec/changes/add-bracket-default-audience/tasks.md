## 1. Servicio

- [x] 1.1 `insertBracket` recibe `audience`; `createBracket` pasa `private` (comentario: publicarlo publica la página del torneo)
- [x] 1.2 `joinTournament` resuelve la audiencia con `resolveNewContentAudience(ownerId, "list")` antes de la transacción y la pasa
- [x] 1.3 Tests de servicio: sin preferencia → `followers`; con preferencia `private`/`public`; cuadro existente conserva su audiencia;
      `createBracket` con preferencia `public` → `private`; ajustar tests que daban por hecho `private` al unirse

## 2. Textos y documentación

- [x] 2.1 `messages/{es,en}/users.json`: el control de audiencia por defecto nombra los cuadros de torneos que juegas
- [x] 2.2 `messages/{es,en}/info.json` (Ayuda: audiencia de cada registro) y fecha de la Ayuda en `src/lib/info-pages.ts`
- [x] 2.3 `docs/05-features/tournaments.md`: cómo nace el cuadro al jugar un torneo (y el de origen, «Solo yo»)

## 3. Verificación

- [x] 3.1 Smoke `brackets`/`tournaments` y E2E de cuadros: ajustar lo que suponía privado
- [ ] 3.2 `pnpm run verify` con smokes, `npx vitest run src/test src/i18n scripts`, E2E completo, recorrido en el navegador
