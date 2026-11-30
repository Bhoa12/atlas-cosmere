# Hoid IA — dominios de independencia editorial (registro v2)

## Decisión

Run 434 consolida la identidad de revisores en una única autoridad: el registro Ed25519 firmado por la raíz. Cada clave contiene un `independenceDomain` canónico. La atestación no puede declarar ni sobrescribir ese dominio.

## Contrato del registro

- `HoidReviewerTrustRegistryUnsigned.schemaVersion = 2`.
- La carga raíz usa separación de dominio `hoid-reviewer-trust-registry-ed25519-v2`.
- El payload firmado incluye `keyId`, `reviewerId`, `independenceDomain`, algoritmo, clave pública, estado, vigencia, revocación y repositorios autorizados.
- Los dominios usan identificadores ASCII minúsculos canónicos.
- Un `reviewerId` solo puede pertenecer a un dominio, incluso si posee varias claves.
- Distintos revisores pueden compartir dominio; no cuentan como independientes entre sí.
- Las claves, dominios y repositorios se ordenan y canonicalizan antes de verificar la firma raíz.

## Aplicación del quórum

Las cuatro rutas que consumen firmas de revisores aplican la misma semántica:

1. `editorialReviewBundleQuorum.ts`: dos aprobaciones deben proceder de dos dominios.
2. `signedEditorialBundlePromotionAuthority.ts`: el número de dominios distintos debe alcanzar `request.minimumApprovals` antes de consultar GitHub o el progreso de promoción.
3. `epistemicEvidenceBalanceReviewSignatures.ts`: las dos revisiones autenticadas deben pertenecer a dos dominios.
4. `curatedReadingPathCatalogue.ts`: las aprobaciones de rutas de lectura deben alcanzar dos dominios antes de recomendar itinerarios firmados.

La verificación de una firma solo prueba autenticidad de clave. El quórum de dominios añade la condición de independencia. Una firma válida de un revisor que comparte dominio con otro no aumenta el quórum.

## Migración y fallo cerrado

- Los registros schema v1 se rechazan como `invalid-registry`.
- No existe fallback, inferencia por nombre de usuario, correo, equipo GitHub, número de claves ni metadatos de la atestación.
- La migración requiere emitir un registro v2 y firmarlo con la raíz ya fijada fuera del propio registro.
- El mínimo de revisión monotónica sigue siendo obligatorio y se conserva en almacenamiento resistente a rollback.
- Si falta el dominio, el dominio no es canónico, una identidad aparece en dos dominios o la firma raíz no cubre el campo, la verificación falla cerrada.

## Límites

Este cambio modifica contratos y pruebas, no provisiona claves reales ni asigna dominios de producción. Los dominios de los fixtures son sintéticos. No promueve borradores, no escribe conocimiento editorial de producción, no cambia el progreso y no modifica límites de spoilers. No lee, copia ni sube texto de EPUB.

## Semántica de seguridad y gobernanza

`independenceDomain` es una **declaración de política autenticada por la raíz**, no una prueba criptográfica de que dos organizaciones sean jurídicamente o materialmente independientes. La firma raíz demuestra que la autoridad de confianza asignó esos dominios; no demuestra por sí sola que la asignación sea correcta.

Por tanto:

- El runtime solo puede contar dominios distintos cuando proceden del registro raíz-firmado. No debe inferir independencia a partir de nombres, correos, equipos, repositorios o claves diferentes.
- La autoridad que administra la raíz debe verificar fuera de banda la separación de control, la ausencia de conflictos de interés, la custodia de claves y el proceso de alta, suspensión y revocación de revisores.
- La asignación o el cambio de dominio debe dejar un expediente auditable y requerir control independiente de quien redacta o revisa el contenido.
- La rotación de claves de un mismo `reviewerId` conserva su dominio; cambiar de dominio requiere una decisión explícita de gobernanza, no una nueva clave.
- Los dominios de los tests son sintéticos. Este repositorio no provisiona ni acredita dominios organizativos de producción.

Una raíz firmada no convierte una clasificación administrativa incorrecta en independencia real. Si la gobernanza externa no puede respaldar la separación, el host debe abstenerse de tratar esos revisores como quórum independiente.
