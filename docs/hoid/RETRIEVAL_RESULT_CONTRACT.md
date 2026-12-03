# Hoid IA — contrato tipado de recuperación

## Objetivo

Separar la recuperación bibliográfica de la autorización de spoilers y de la generación. Un catálogo indica qué obras existen; no acredita que un pasaje haya sido leído o recuperado.

## Resultado de recuperación

El adaptador devuelve una de estas variantes discriminadas:

- `retrieved`: incluye identificador de fuente, obra, edición, revisión del manifiesto, coordenadas canónicas y fragmento recuperado en memoria. El fragmento no debe persistirse en logs ni telemetría.
- `unavailable`: incluye la consulta normalizada y un código de causa seguro (por ejemplo, archivo ausente o coordenada no resoluble); no incluye texto inferido.
- `not-checked`: indica que no se intentó recuperar; no puede usarse como evidencia.

Los errores del adaptador son errores operacionales, no resultados `retrieved`. Nunca deben convertirse en contenido factual alternativo.

## Reglas de confianza

1. El adaptador no decide si una evidencia es admisible para el progreso actual.
2. El identificador de fuente y las coordenadas deben proceder del catálogo/manifiesto autenticado, no del modelo.
3. El host valida obra, edición, revisión y coordenada antes de evaluar progreso.
4. Solo resultados `retrieved` validados pueden pasar al filtro de spoilers.
5. Cada afirmación debe citar IDs de evidencia aprobados; evidencia desconocida, vacía o de otra obra se rechaza.
6. Si falta el pasaje, Hoid declara que no puede verificarlo; no reconstruye ni cita de memoria.
7. La recuperación no autoriza publicación: la respuesta requiere todavía revisión de spoilers y autorización de publicación vigente.

## Datos privados y derechos

El catálogo puede conservar metadatos bibliográficos y estructura de lectura de los EPUB aportados. No se deben copiar ni subir capítulos, pasajes extensos o el texto íntegro. Los resúmenes han de ser originales y vinculados a evidencias realmente accesibles.

## Matriz mínima de pruebas

- Fuente ausente → `unavailable`, sin texto factual.
- No se ha consultado → `not-checked`, no autorizable.
- Coordenada desconocida o edición/revisión discordante → rechazo del host.
- Pasaje recuperado con coordenadas válidas → candidato, aún sujeto a progreso y política.
- Error del proveedor de almacenamiento → error operacional, nunca `retrieved`.
- Resultado manipulado por el modelo o con campos extra → rechazo de validación.
- Dos obras en una respuesta → autorización independiente por obra y por evidencia.
- Logs/telemetría → no contienen texto recuperado.

## Criterio de aceptación

La futura implementación debe validar el esquema en el límite del host y demostrar con pruebas que solo un resultado recuperado, verificable y autorizado puede alimentar afirmaciones publicables. Este documento no afirma que los EPUB privados estén disponibles en el entorno ni que se hayan consultado.
