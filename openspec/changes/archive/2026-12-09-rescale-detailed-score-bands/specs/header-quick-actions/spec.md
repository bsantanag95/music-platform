## MODIFIED Requirements

### Requirement: Acción Valorar

El chip **Valorar** SHALL, tras elegir el objetivo, mostrar las estrellas (½ a 5) y un **deslizador** de
puntuación detallada (1–100) con botones − y +, el mismo de la valoración propia del álbum, ambos con el valor
vigente si la persona ya valoró el objetivo. Tocar una estrella SHALL guardar al instante; si existe un puntaje
detallado coherente con las nuevas estrellas SHALL conservarse y, si deja de serlo, SHALL guardarse sin él y
avisarse. Con estrellas, el deslizador SHALL limitarse a su tramo (4★ → 86–90); sin estrellas SHALL ir de 1 a 100.
El deslizador SHALL mostrar `—/100` hasta que se elige un valor, y el botón **Guardar** SHALL estar deshabilitado
mientras no haya un valor distinto del vigente. Guardar SHALL enviar solo el puntaje y aplicar las estrellas que
el servidor derive de él, de modo que nunca se envíe una combinación incoherente. El diálogo SHALL NOT editar la
reseña ni el comentario: tras guardar SHALL ofrecer un enlace a la página del objetivo para ampliarlos.

#### Scenario: Valorar un álbum sin valoración previa

- **WHEN** una persona elige un álbum y toca la cuarta estrella
- **THEN** se guarda una valoración de 4 estrellas y se confirma con un enlace a la página del álbum

#### Scenario: Valoración previa precargada

- **WHEN** una persona elige un álbum que ya valoró con 3,5 estrellas
- **THEN** las estrellas se muestran en 3,5 antes de tocar nada

#### Scenario: Puntaje detallado incoherente

- **WHEN** una persona con 3 estrellas y puntaje 75 elige un álbum y toca 5 estrellas
- **THEN** se guardan 5 estrellas sin el puntaje 75 y se avisa que el puntaje detallado se quitó

#### Scenario: Puntuar con el deslizador

- **WHEN** una persona sin valoración previa elige un álbum, mueve el deslizador a 92 y activa Guardar
- **THEN** se guarda el puntaje 92 y las estrellas pasan al valor que el servidor deriva de él (4,5)

#### Scenario: Deslizador limitado al tramo

- **WHEN** una persona elige un álbum que ya valoró con 4 estrellas
- **THEN** el deslizador va de 86 a 90 y Guardar está deshabilitado hasta que cambie el valor

#### Scenario: Puntuación precargada

- **WHEN** una persona elige un álbum que ya valoró con puntaje 95
- **THEN** el deslizador y el valor muestran 95 antes de tocar nada
