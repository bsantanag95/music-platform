## Why

Los pronombres aparecen en el editor del perfil como un selector ya desplegado con «Sin especificar», como si fueran un dato
que toda persona debe resolver. Son opcionales y personales: deben estar apagados por defecto y que la persona decida, en sus
ajustes, si quiere usarlos y cuáles.

## What Changes

- En Ajustes → Perfil los pronombres arrancan **apagados**: solo se ve el interruptor «Mostrar mis pronombres en el perfil».
- Al encenderlo aparece la lista (él, ella, elle, «Otro…») sin ninguna opción elegida; hasta que se elige una no hay nada que
  guardar y no se muestra nada en el perfil.
- La opción «Sin especificar» desaparece: apagar el interruptor y guardar borra los pronombres.
- Un perfil con pronombres ya guardados (de la lista o texto libre) arranca con el interruptor encendido y su elección.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `profile-personal-info`: requisitos «Pronombres» y «Ejemplo de los pronombres en el editor».

## Impact

Solo interfaz y textos: `OwnerIdentityEditor` y `messages/{es,en}/users.json`. La API, el esquema y los datos guardados no cambian
(sin pronombres sigue siendo `pronoun_set`/`pronouns` en `NULL`), así que no hay migración.
