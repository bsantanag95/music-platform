# Diseño

## D1. Un solo reparto por eje

`groupFamiliesByAxis` (`families.ts`, puro) reparte una lista de claves en `sound`, `scene` y `other` conservando el orden. Lo usan la cabecera del
género, la huella y todos los selectores: ninguna pantalla decide por su cuenta qué es una escena.

## D2. «Escenas donde suena»

Solo en géneros sin escena propia. Son las escenas de sus subgéneros (a cualquier profundidad) que tengan algún artista, y solo las que Explorar
muestra (5 artistas o más), para no enlazar a listados casi vacíos. Medido en las dos bases locales: menos de 5 ms por género, 160 ms la primera
consulta. Con los datos actuales de la base real: Pop → K-pop y Corea, Latina; Rock, Hip hop y Jazz → Latina; Metal → ninguna.

## D3. Huella: dos crestas y un sonido por género de escena

- `genres` (hasta 8): sonidos y otras formas. `scenes` (hasta 4): escenas. Las otras formas quedan con los sonidos porque casi nadie las tiene y una
  tercera cresta de una barra no diría nada.
- Un género **con escena** suma solo a su **primer** sonido. K-pop está en cuatro (Pop, Electrónica, Hip hop y R&B) para que se encuentre por
  cualquiera de ellos, pero en un retrato de gusto esas cuatro barras dicen lo mismo cuatro veces. Afecta a los 20 géneros de escena con más de
  un sonido. Los géneros sin escena siguen sumando a todas sus familias. La regla vale también para los géneros declarados: si no, declarar k-pop
  diría «declaraste Electrónica, pero no aparece».
- Las dos crestas comparten la escala: con una propia, una escena con 2 discos se vería tan grande como un sonido con 40.
- La frase del resumen y la imagen para compartir usan el primer sonido y, si no hay ninguno, la primera escena.

Alternativa descartada: repartir el disco en fracciones entre sus familias. La cifra dejaría de ser un número de discos.

## D4. Selectores

- Menús con sitio (`<optgroup>` en `/caminos`, desplegable «Otras familias»): tres grupos con los títulos de Explorar.
- Filas de chips (Torneos, coronados): la fila «Género» lleva «Todos», los sonidos y las otras formas; una segunda fila, «Escena», aparece solo si hay
  escenas que ofrecer. Es el mismo parámetro: se elige una u otra, no las dos.

## Riesgos

- La cresta de un perfil existente puede cambiar de barras. Es lo buscado; no hay datos guardados que migrar.
- Quien consuma `genres` de la API y espere escenas ahí tiene que leer `scenes`. Hoy ningún cliente del proyecto lo hace.
