# ADR 0076: Intención de comentar al autenticarse

**Estado:** Aceptada (2026-12-08, `redesign-comment-box-phase2`). Amplía los ADR 0052, 0054 y 0055 sin reescribirlos.

## Contexto

La sección de comentarios de artista, álbum y canción invita a quien no tiene sesión a «Iniciar sesión» o «Crear cuenta». Hasta ahora el login llevaba
a Inicio y el registro a la bienvenida: la persona perdía la página donde quería comentar. El retorno después de autenticarse no acepta una URL del
cliente (`returnTo`) para no abrir una redirección abierta; las únicas excepciones son las formas cerradas de `BuildIntent`. El ADR 0055 pide que una
cuarta intención se sume como otra forma, con su ADR.

## Decisión

Una **cuarta forma** de `BuildIntent`, `{ kind: "comment", target, id }`, con las mismas garantías:

- El registro, el login y `GET /api/auth/google/start` aceptan `comentar=<tipo>:<uuid>`. `tipo` es `artist`, `album` o `song`; el id tiene que ser
  un identificador válido. Cualquier otro valor se descarta y el flujo sigue sin intención.
- El destino lo arma el código: `/<locale>/<tipo>/<uuid>#comentar`. No se comprueba que el objeto exista: si no existe, la página responde 404 como
  con cualquier enlace roto, y el destino sigue siendo de este sitio.
- Si llegan varias intenciones, la de comentar es la de menor prioridad (Lámina, discografía, año, comentar).
- En Google viaja en el estado del flujo y se revalida al volver, como las otras.
- Manda sobre `onboarded_at` nula: la bienvenida queda pendiente, como con las demás intenciones.
- Con sesión y el fragmento `#comentar`, la sección de comentarios abre el formulario, lo lleva a la vista, lo enfoca y quita el fragmento de la
  dirección (`history.replaceState`). Un fragmento no viaja al servidor, así que no afecta la caché ni la redirección canónica.

## Alternativas descartadas

- **`?next=<ruta>` genérico:** obligaría a validar rutas arbitrarias y abriría la puerta a redirecciones abiertas, lo que el retorno cerrado evita.
- **Intención sin tipo, solo el id:** el id no dice si es artista, álbum o canción, y adivinarlo costaría consultas en el retorno.
- **Volver sin abrir el formulario:** la persona tendría que encontrar de nuevo la sección y abrirla; el fragmento cuesta poco y cierra el gesto.

## Consecuencias

- `BuildIntent` deja de ser solo de "Arma la tuya": es la lista cerrada de retornos permitidos tras autenticarse. Una quinta forma se suma igual, con
  su ADR o una ampliación de este.
