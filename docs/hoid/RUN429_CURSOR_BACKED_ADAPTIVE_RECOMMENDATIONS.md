# Run 429 — cursor-backed adaptive recommendation conversation

## Objetivo

Conectar el puerto adaptativo exact-unit de Run 428 con la ruta conversacional de descubrimiento de Hoid, reutilizando el único progreso duradero que Atlas ya mantiene.

## Arquitectura

- El host recibe el refresco del ledger cursor-v2 existente.
- `projectHoidCursorProgressToUnitProgress` valida cada cursor contra el manifiesto de edición y construye una proyección v3 de solo lectura.
- `createHoidTrustedAdaptiveReadingRecommendationScreenPort` vuelve a leer el progreso antes y después de resolver rutas y preferencias.
- `projectHoidAdaptiveReadingRecommendationsForConversation` acepta únicamente resultados de pantalla marcados en memoria y los convierte en texto de conversación seguro.
- `HoidScreen` utiliza esta ruta para las preguntas de descubrimiento; si el puerto no está disponible, conserva el comportamiento anterior y falla de forma explícita.

## Fuente única de progreso

El adaptador no crea una base de datos, ledger ni coordinador adicional. Cada lectura llama a `refreshHoidCursorProgressSnapshot` y proyecta el snapshot durable cursor-v2 al contrato exact-unit v3. No existe compare-and-swap ni mutación desde el recomendador.

## Seguridad narrativa

- Solo recomienda retomar unidades ya abiertas; no avanza el cursor ni crea un destino de navegación.
- La unidad abierta sigue sin considerarse completada.
- Si la revisión cambia entre lecturas, la proyección completa se descarta.
- Las nuevas obras solo pueden aparecer desde el puerto de rutas editoriales firmado y verificado.
- El catálogo de rutas interobra continúa vacío; por tanto, el resultado normal incluye una abstención explícita y no deduce orden de publicación, catálogo o fandom.
- Las preferencias se leen localmente y no modifican elegibilidad ni límites de spoilers.
- Los resultados no contienen fingerprints, localizadores EPUB, IDs de evidencia ni firmas.

## Proveedor e integración

No se añade SDK ni transporte de IA. La ruta de recomendación es local y metadata-only. La configuración de respuestas narrativas del host sigue siendo independiente; este cambio no crea claves, firmas ni configuración de proveedor. Si el bootstrap de conversación no está configurado, las respuestas narrativas continúan bloqueadas.

## Fuentes privadas

No se abren ni se extraen capítulos de `cosmere.epub` ni de los EPUB de Roshar en esta fase. Se utilizan los manifiestos y metadatos estructurales ya verificados en el repositorio. No se copia ni sube texto protegido.

## Pruebas

- Adaptación cursor-v2 → exact-unit v3.
- Doble lectura y detección de deriva de revisión.
- Snapshot corrupto o edición no verificable.
- Fallo de almacenamiento.
- Preferencias locales.
- Rechazo de accessors y propiedades desconocidas.
- Proyección conversacional con marca en memoria.
- Rechazo de proyecciones y elementos falsificados.
- Estado vacío y abstención de rutas interobra.

Las pruebas utilizan fixtures sintéticos; no acreditan contenido narrativo ni una ruta editorial real.

## Archivos

- `src/hoid/cursorBackedAdaptiveRecommendationScreenPort.ts`
- `src/hoid/cursorBackedAdaptiveRecommendationScreenPort.test.ts`
- `src/hoid/adaptiveReadingRecommendationConversationProjection.ts`
- `src/hoid/adaptiveReadingRecommendationConversationProjection.test.ts`
- Integración en `src/screens/HoidScreen.tsx` y `src/screens/HoidTrustedScreenHost.tsx`
