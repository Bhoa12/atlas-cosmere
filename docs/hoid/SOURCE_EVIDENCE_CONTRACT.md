# Hoid IA — contrato de evidencia y procedencia

Estado: propuesta de arquitectura; no habilita respuestas por sí solo.

## Objetivo

Separar la recuperación de material de la autorización narrativa. Ningún texto recuperado se considera evidencia fiable solo porque un proveedor lo haya devuelto.

## Registro de fuente

Cada fuente debe declarar:
- `sourceId`: identificador estable, no derivado del título.
- `workId` y `editionId`: obra y edición exactas.
- `manifestRevision`: revisión del índice canónico.
- `locator`: sección/capítulo estable dentro de esa edición.
- `availability`: `available`, `unavailable` o `not-ingested`.
- `contentDigest`: digest del fragmento local, cuando exista; nunca sustituye a la validación de procedencia.
- `rightsProfile`: política de uso autorizada para la fuente.

No registrar texto íntegro del EPUB en logs, telemetría, prompts de diagnóstico ni artefactos CI.

## Evidencia por afirmación

Una afirmación narrativa debe referenciar uno o más `evidenceId`. La evidencia contiene solo identificadores, localizadores y estado de verificación; el pasaje se mantiene en el almacén privado y se entrega al generador únicamente después de autorizar su alcance.

Estados:
- `verified`: localizador resuelto contra el manifiesto y contenido accesible.
- `unavailable`: fuente o pasaje no accesible.
- `unverified`: origen, edición o localizador sin comprobar.

Solo `verified` puede respaldar una afirmación factual sobre la trama. Los otros estados obligan a abstenerse de esa afirmación, no a completarla por conocimiento general del modelo.

## Validación determinista

Antes de usar evidencia, el host comprueba:
1. que sourceId, workId y editionId coinciden con el catálogo;
2. que manifestRevision está vigente;
3. que locator existe y se normaliza a una posición canónica;
4. que la evidencia pertenece a la obra autorizada por el usuario;
5. que el evaluador de spoilers permite esa posición;
6. que el contenido privado sigue accesible y coincide con su digest esperado.

Cualquier fallo es cerrado: no se degrada a búsqueda web ni a memoria del modelo de forma silenciosa.

## Catálogo

El catálogo bibliográfico aportado por el usuario se conserva como metadatos de títulos, sin asumir que sus cuerpos EPUB están disponibles en el runtime. Roshar y las novelas independientes mantienen identificadores de obra separados; las relaciones entre obras son metadatos explícitos, no autorización implícita de spoilers.

## Privacidad y derechos

- No copiar ni subir texto íntegro protegido.
- Los resúmenes deben ser originales, breves y respaldados por evidencia verificada.
- Los logs contienen IDs, códigos de decisión y métricas; no pasajes ni consultas que reproduzcan texto protegido.
- La ausencia de una fuente se comunica claramente.

## Pruebas de conformidad

1. Un pasaje con edición distinta no valida.
2. Una revisión de manifiesto obsoleta no valida.
3. Un locator inexistente no valida.
4. Evidencia unavailable/unverified no respalda afirmaciones narrativas.
5. Digest distinto invalida la evidencia.
6. Una obra relacionada no hereda autorización de progreso.
7. Ningún error produce texto narrativo de fallback.
8. Los logs de fallo no incluyen el contenido del pasaje.

Este contrato debe implementarse y probarse en el host antes de conectar proveedores de recuperación o generación.
