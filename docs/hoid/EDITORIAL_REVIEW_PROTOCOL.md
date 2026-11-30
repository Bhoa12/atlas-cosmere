# Hoid IA — protocolo de revisión editorial independiente

## Estado

Contrato v2 y evaluador de revisión implementados en Run 433. El protocolo todavía no está conectado al registro de producción ni a una identidad de revisores real.

## Objetivo

Permitir que un borrador editorial original pase por una revisión reproducible sin acoplar Hoid a un proveedor de firmas, identidad o almacenamiento. El resultado positivo significa únicamente que se ha satisfecho el quórum de revisión; no activa conocimiento ni permite mostrar contenido a lectores.

## Contrato de atestación

Cada revisor emite una atestación versionada que vincula:

- ID inmutable del borrador;
- ID aleatorio de la ronda de revisión, generado por el host para cada ciclo y no reutilizado;
- SHA-256 del resumen original;
- ID de edición, fingerprint de navegación y digest del documento fuente;
- ID de clave del revisor;
- decisión `approve` o `reject`;
- instante de emisión y caducidad;
- firma opaca.

La carga firmada v2 se serializa con `canonicalHoidEditorialReviewSigningPayload()` e incluye `reviewRoundId`; la firma queda fuera de esa carga. El host debe generar `reviewRoundId` con un CSPRNG, persistirlo junto al ciclo de revisión y no reutilizarlo. El formato criptográfico y la gestión de claves pertenecen al adaptador de confianza.

## Política de quórum

- Se requieren dos aprobaciones.
- Las aprobaciones deben corresponder a dos principales distintos.
- Los principales deben pertenecer a dos dominios de independencia distintos, resueltos por el directorio de confianza; dos claves o dos nombres no demuestran independencia.
- El autor del borrador no puede aprobarlo.
- Cualquier rechazo autenticado veta el paquete.
- Atestaciones futuras, caducadas, duplicadas o ligadas a otro resumen/edición/documento invalidan la evaluación.
- Un puerto de confianza ausente, cancelado o fallido produce abstención; nunca se interpreta como aprobación.
- Cada atestación debe coincidir con el `reviewRoundId` activo; una firma de una ronda anterior no es válida para una ronda nueva.
- Los lotes todavía pendientes no se consumen, para permitir que el host incorpore revisiones posteriores sin invalidar las primeras.
- Cuando el resultado es terminal (rechazo autenticado o quórum independiente completo), el evaluador solicita una reserva atómica de todo el lote. Si cualquier atestación ya se consumió, se rechaza el lote completo; no se permite consumo parcial.
- El adaptador debe persistir las reservas por `(draftId, reviewRoundId, attestationId)` y resolver concurrencia mediante una operación atómica. Repetir una evaluación con una atestación ya consumida no puede volver a producir quórum.
- Si el registro durable de replay no está disponible, la evaluación se abstiene.

La ventana máxima de validez de una atestación es de 30 días.

## Frontera de proveedor

`HoidEditorialReviewTrustPort` es el único contrato externo. `verify()` debe comprobar la firma sobre la carga canónica, la revocación de claves y resolver el principal, su dominio de independencia y el permiso de revisión desde una fuente de confianza. No debe confiar en identidades o dominios declarados por la atestación. `consumeBatch()` debe reservar de forma atómica todas las atestaciones verificadas y devolver `false` si alguna ya se consumió; el contrato no admite una reserva parcial.

La aplicación debe suministrar el principal del autor desde metadatos de procedencia autenticados. El evaluador no infiere autoría.


## Relación con la ruta de revisión de bundle existente

El repositorio también contiene una ruta distinta y más integrada para revisar el bundle completo:

- `editorialReviewBundleQuorum.ts`;
- `editorialReviewSignatures.ts`;
- `editorialBundlePromotionAuthority.ts`.

Esa ruta reconstruye los cuatro grupos editoriales, vincula las firmas al fingerprint del bundle, al plan de promoción, al snapshot de progreso y al HEAD/base del Pull Request, y exige verificación Ed25519 contra un registro de revisores firmado por una raíz.

Este protocolo v2 es una frontera genérica experimental; **no sustituye ni debe conectarse en paralelo** con la ruta de bundle. Antes de cualquier integración hay que elegir una autoridad única o diseñar un adaptador explícito. Mantener dos quórums y dos fuentes de identidad produciría políticas divergentes.

Resolución en Run 434: la autoridad Ed25519 del bundle pasa a un registro raíz-firmado schema v2. Cada clave contiene un `independenceDomain` autenticado; el mismo `reviewerId` no puede mapear a dominios distintos. El quórum de bundle, la promoción por paquete, las revisiones de balance epistemológico y el catálogo de rutas de lectura cuentan dominios distintos, no claves ni nombres. El protocolo genérico v2 de este documento continúa experimental y no se conecta en paralelo: su adaptador de confianza deberá resolver identidad y dominio desde esta misma autoridad.

## No-promoción

`approved-for-editorial-promotion` no es una autorización de producción. El módulo:

- no modifica `HOID_EDITORIAL_DRAFTS`;
- no escribe `HOID_EDITORIAL_KNOWLEDGE` ni `HOID_APPROVED_CLAIMS`;
- no crea recibos de activación;
- no cambia progreso ni límites de spoilers;
- no devuelve el resumen, pasajes, títulos de capítulo ni hashes en el resultado.

Una futura promoción requiere un comando distinto, una recepción firmada y una segunda validación de procedencia y watermark de lectura. Hasta entonces, los 69 borradores registrados continúan pendientes de revisión y el registro de producción permanece vacío.

## Privacidad y fuentes

Este cambio no inspecciona EPUB, no incorpora texto de origen y no copia pasajes. Los tests utilizan atestaciones y revisores sintéticos. La disponibilidad actual de `cosmere.epub` no se presupone.

## Validación

`editorialReviewProtocol.test.ts` cubre canonicalización v2, vinculación exacta de resumen/fuente/ronda, quórum, independencia, veto, autoría, caducidad, duplicados, lotes hostiles, cancelación, reserva atómica anti-replay y separación entre revisión y promoción.
