# Hoid IA — protocolo de revisión editorial independiente

## Estado

Contrato y evaluador de revisión implementados en Run 432. El protocolo todavía no está conectado al registro de producción ni a una identidad de revisores real.

## Objetivo

Permitir que un borrador editorial original pase por una revisión reproducible sin acoplar Hoid a un proveedor de firmas, identidad o almacenamiento. El resultado positivo significa únicamente que se ha satisfecho el quórum de revisión; no activa conocimiento ni permite mostrar contenido a lectores.

## Contrato de atestación

Cada revisor emite una atestación versionada que vincula:

- ID inmutable del borrador;
- SHA-256 del resumen original;
- ID de edición, fingerprint de navegación y digest del documento fuente;
- ID de clave del revisor;
- decisión `approve` o `reject`;
- instante de emisión y caducidad;
- firma opaca.

La carga firmada se serializa con `canonicalHoidEditorialReviewSigningPayload()`. La firma queda fuera de esa carga. El formato criptográfico y la gestión de claves pertenecen al adaptador de confianza.

## Política de quórum

- Se requieren dos aprobaciones.
- Las aprobaciones deben corresponder a dos principales distintos.
- Los principales deben pertenecer a dos dominios de independencia distintos, resueltos por el directorio de confianza; dos claves o dos nombres no demuestran independencia.
- El autor del borrador no puede aprobarlo.
- Cualquier rechazo autenticado veta el paquete.
- Atestaciones futuras, caducadas, duplicadas o ligadas a otro resumen/edición/documento invalidan la evaluación.
- Un puerto de confianza ausente, cancelado o fallido produce abstención; nunca se interpreta como aprobación.

La ventana máxima de validez de una atestación es de 30 días.

## Frontera de proveedor

`HoidEditorialReviewTrustPort` es el único contrato externo. Su implementación debe verificar la firma sobre la carga canónica, comprobar revocación de claves y resolver el principal, su dominio de independencia y el permiso de revisión desde una fuente de confianza. No debe confiar en identidades o dominios declarados por la atestación.

La aplicación debe suministrar el principal del autor desde metadatos de procedencia autenticados. El evaluador no infiere autoría.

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

`editorialReviewProtocol.test.ts` cubre canonicalización, vinculación exacta de resumen y fuente, quórum, independencia, veto, autoría, caducidad, duplicados, lotes hostiles, cancelación y separación entre revisión y promoción.
