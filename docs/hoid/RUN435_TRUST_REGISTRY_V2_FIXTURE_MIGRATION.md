# Hoid IA — migración de fixtures al registro de confianza v2 (Run 435)

## Hallazgo

La integración de Run 434 cambió correctamente el contrato del registro editorial de revisores a schema v2. El campo `independenceDomain` forma parte del payload firmado por la raíz y se valida antes de aceptar cualquier clave.

Cinco workflows de integración del HEAD de Run 434 fallaron por fixtures heredados que todavía construían registros schema v1 o claves sin dominio. El comportamiento de producción fue el esperado: fallar cerrado ante un registro antiguo o incompleto.

## Correcciones

Se migran exclusivamente los fixtures sintéticos de:

- `trustedConversationScreenPort.test.ts`: clave con dominio y registro schema v2.
- `trustedPresentationHost.test.ts`: clave con dominio y registro schema v2.
- `remoteTrustRevisionWitness.test.ts`: registro schema v2 y dominio de la clave revisora.

Los dominios de estos fixtures son identificadores de prueba. No representan organizaciones reales ni se usan para provisionar confianza de producción.

## Garantías conservadas

- No se añade fallback para registros schema v1.
- No se infiere independencia a partir del nombre, correo, equipo o número de claves.
- No se cambia la lógica de firma Ed25519 ni el payload de producción.
- No se debilita el quórum por dominios.
- No se modifican progreso, cursores ni límites de spoilers.
- No se promueven borradores ni se escriben afirmaciones editoriales aprobadas.
- No se leen, copian ni suben EPUBs ni texto protegido.

## Validación

Los workflows de integración se ejecutan sobre el HEAD de esta rama. No se considerarán superados hasta que GitHub Actions termine con conclusión satisfactoria, incluido TypeScript estricto en los jobs que lo ejecutan.
