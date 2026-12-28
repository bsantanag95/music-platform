## ADDED Requirements

### Requirement: Página del duelo en vivo
La página de un duelo canción por canción en vivo SHALL mostrar los dos lados y una fila por cruce, con lo de cada lado en su columna. Tocar una canción o un
disco SHALL votarlo y tocar el otro SHALL cambiarlo; retirar el voto SHALL poder hacerse en la página del cruce, enlazada desde su fila. El reparto de un cruce SHALL verse solo tras votarlo. El marcador MUST
NOT mostrarse ni enviarse al navegador antes del cierre. SHALL decir cuántos cruces faltan por votar y llevar al siguiente.

#### Scenario: Votar un cruce
- **WHEN** alguien con sesión toca una canción de un cruce abierto
- **THEN** su voto queda registrado, ve el reparto de ese cruce y el marcador sigue tapado

#### Scenario: Siguiente sin votar
- **WHEN** a alguien le faltan 3 de 12 cruces y toca «Siguiente sin votar»
- **THEN** la página lo lleva al primero que le falta

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión toca una canción
- **THEN** se le invita a entrar para votar y no se registra ningún voto

#### Scenario: Programado
- **WHEN** se abre un duelo que todavía no empieza
- **THEN** se ven los cruces sin poder votar y cuándo empieza

#### Scenario: Terminado
- **WHEN** se abre un duelo que cerró 7 a 5
- **THEN** se ve el marcador, quién ganó, el reparto de cada cruce y, si votó, en cuántos coincidió

### Requirement: El duelo en vivo en las listas
Un duelo en vivo SHALL aparecer donde aparecen los torneos en vivo, nombrado «Canción por canción» o «Disco por disco», con sus dos lados y su cantidad de cruces, sin
nombre de ronda. Quién ganó SHALL verse solo tras el cierre.

#### Scenario: En la lista
- **WHEN** hay un duelo en vivo abierto entre dos discos con 12 cruces
- **THEN** `/live` lo muestra con las portadas de los dos discos, «12 cruces» y cuándo cierra

#### Scenario: Buscar por el disco
- **WHEN** alguien busca en Torneos el nombre de uno de los dos discos
- **THEN** el duelo aparece

### Requirement: Imagen del duelo en vivo
Un duelo en vivo SHALL compartirse con la imagen de «Canción por canción», sin marcador hasta el cierre y con él después. SHALL NOT ofrecer video.

#### Scenario: Compartir abierto
- **WHEN** se comparte un duelo en vivo que se está votando
- **THEN** la imagen muestra los dos lados sin marcador
