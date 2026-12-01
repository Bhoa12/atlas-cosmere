# Hoid IA — recomendaciones adaptativas y límites de producción

## Propósito

Este documento describe la ruta de recomendaciones que existe en el código de Hoid. Distingue las recomendaciones de reanudación, que proceden del progreso real del lector, de las recomendaciones entre obras, que requieren una ruta editorial firmada y evidencia exact-unit. No describe una futura arquitectura como si ya estuviera activa.

## Autoridad y flujo

### 1. Progreso único

Atlas conserva el ledger de cursores v2 como fuente duradera del progreso. `createHoidCursorBackedAdaptiveRecommendationScreenPort()` lo lee y lo proyecta a unidades exactas v3; no crea un segundo ledger ni modifica el cursor.

La pantalla de confianza construye este puerto en `HoidTrustedScreenHost` y entrega el resultado a `HoidScreen`. La proyección se invalida si la revisión o la huella del progreso cambia durante la operación.

### 2. Reanudar una lectura abierta

`buildHoidReadingRecommendationPlan()` usa el manifiesto de la edición y el cursor exacto para sugerir únicamente la unidad que ya está abierta y todavía no se ha completado.

- No adivina el siguiente capítulo.
- No elige automáticamente otro libro.
- No convierte el orden de registro de progreso en una cronología narrativa.
- Cuando una etiqueta de capítulo es ambigua, presenta la unidad exacta del índice en lugar de inventar una etiqueta numérica.

Estas sugerencias no necesitan un catálogo de rutas interobra: se derivan de la autoridad de progreso del propio lector.

### 3. Recomendar otra obra

Una recomendación interobra solo puede proceder de una ruta curada que haya superado las autoridades existentes:

1. catálogo de rutas validado;
2. evidencia narrativa exact-unit y políticas de fuente, primera aparición segura y desbloqueo;
3. evaluación de todos los requisitos de progreso por obra;
4. attestations editoriales independientes y registro de confianza vigente;
5. revalidación antes de proyectar el resultado a la interfaz.

Las dependencias son acumulativas: un requisito de una obra no se satisface con el progreso de otra. No se infiere orden de publicación, cronología ni una secuencia global del Cosmere a partir de los títulos del catálogo.

### 4. Preferencias locales

`HoidReaderRecommendationPreferences` permite al lector:

- priorizar obras ya presentes en una proyección confiable;
- relegar obras sin excluirlas del catálogo;
- limitar la cantidad visible a 1, 3 o 5.

Las preferencias se almacenan localmente y solo reordenan o limitan rutas que ya fueron autorizadas. No pueden crear rutas, añadir obras ausentes, cambiar requisitos, desbloquear evidencia ni modificar el progreso.

### 5. Proyección conversacional

`projectHoidAdaptiveReadingRecommendationsForConversation()` acepta únicamente una proyección de pantalla marcada en memoria y vinculada al progreso vigente.

La conversación puede mostrar:
- las unidades abiertas que se pueden retomar;
- las rutas interobra que hayan sido verificadas y autorizadas;
- una abstención genérica cuando no exista una ruta publicable o no se pueda verificar el estado.

La proyección conversacional no revela IDs internos, fingerprints, localizadores privados, revisores ni el detalle de requisitos que podrían delatar una ruta bloqueada. La selección de otra obra es siempre manual; no inicia una lectura ni navega a un capítulo.

## Integración en pantalla

`HoidTrustedScreenHost` crea el puerto cursor-backed usando el refresco del cursor de Atlas y las preferencias locales. `HoidScreen` utiliza la ruta `curated-discovery` y convierte el resultado en texto conversacional.

Se conserva un fallback de compatibilidad para hosts antiguos que solo proporcionan el puerto curado confiable. Ese fallback también exige el capability de confianza del puerto; no acepta un objeto de UI estructuralmente parecido como autorización.

## Separación respecto a las respuestas narrativas

El recomendador no es el motor de respuestas.

- El runtime de respuestas narrativas de producción es exact-unit y valida claims aprobados, evidencias, políticas de desbloqueo y progreso actual.
- El Answer Safety Kernel numérico de proveedor neutral es un prototipo aislado; no sustituye al runtime exact-unit ni debe conectarse a la pantalla mientras use cursores numéricos simplificados.
- El proveedor de IA no decide qué obra recomendar ni qué evidencia está desbloqueada. La selección de claims y la generación están subordinadas a las autoridades de aplicación.

## Estado de producción observado en la base de Run 444

La auditoría de cobertura asociada a esta base registra:

| Indicador | Estado |
|---|---:|
| Obras catalogadas | 24 |
| Localizadores de navegación verificados | 1.110 |
| Documentos de capítulo inspeccionados por huella | 120 |
| Resúmenes originales en staging | 75 |
| Resúmenes pendientes de revisión | 75 |
| Entradas de conocimiento narrativo en producción | 0 |
| Claims narrativos aprobados | 0 |

El catálogo de rutas interobra publicadas continúa sin rutas narrativas verificadas. Por tanto, el comportamiento honesto actual es ofrecer reanudación de lecturas abiertas cuando exista progreso, y abstenerse de inventar un orden entre obras.

El inventario consultado para Run 444 contenía las ediciones únicas de Roshar, pero no `cosmere.epub`. Las 17 obras de ese paquete siguen en el catálogo bibliográfico como metadatos; no se debe afirmar que sus capítulos se han inspeccionado en esta ejecución ni generar resúmenes nuevos sin acceso verificable.

Estas cifras son una instantánea de la base de Run 444, no un contador dinámico de la aplicación.

## Criterios para publicar una ruta nueva

Una ruta interobra no debe pasar a producción hasta que:

- cada paso y cada afirmación de su justificación tenga evidencia original revisada;
- cada evidencia tenga referencias exact-unit válidas para fuente, primera aparición segura y desbloqueo;
- el grafo completo de dependencias esté libre de referencias desconocidas, ciclos y ambigüedades;
- el progreso de cada obra requerida se evalúe por separado;
- las aprobaciones independientes estén autenticadas contra el fingerprint exacto del catálogo;
- una nueva evaluación confirme catálogo, registro de confianza, evidencias y progreso inmediatamente antes de presentar la ruta;
- las pruebas demuestren que preferencias y UI no pueden añadir destinos ni revelar rutas bloqueadas.

Una firma acredita la decisión editorial sobre el paquete exacto; no sustituye la verificación de fuentes ni convierte por sí sola una afirmación no respaldada en un hecho.

## Pruebas de referencia

Las suites principales para mantener esta frontera son:

- `readingRecommendationPlanner.test.ts`
- `adaptiveReadingRecommendations.test.ts`
- `readerRecommendationPreferences.test.ts`
- `curatedReadingPathCatalogue.test.ts`
- `curatedPathRecommendationDisplayProjection.test.ts`
- `trustedCuratedPathRecommendationScreenPort.test.ts`
- `trustedAdaptiveReadingRecommendationScreenPort.test.ts`
- `cursorBackedAdaptiveRecommendationScreenPort.test.ts`
- `adaptiveReadingRecommendationConversationProjection.test.ts`
- pruebas de integración de `HoidScreen` y `HoidTrustedScreenHost`

Los fixtures sintéticos validan contratos y mecanismos. No son rutas canónicas del Cosmere ni aprobaciones editoriales reales.


## Composición con explicaciones — Run 452

trustedReaderTurnComposition.ts añade un sink de revisión por turno que combina la proyección adaptativa y el documento de explicación únicamente si el permiso final del host coincide con la misma revisión y fingerprint de progreso. La huella se conserva en un WeakMap privado; no se expone a la UI ni al proveedor.

Si el progreso cambia entre la preparación de recomendaciones y la presentación exact-unit, la composición limpia el turno completo. El sink debe pasarse únicamente a session.answerReviewPath() de una sesión trusted graph real. El flujo sigue en review-only y no está conectado a la pantalla de producción. Véase TRUSTED_READER_TURN_COMPOSITION.md.
