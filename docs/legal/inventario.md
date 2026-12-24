# Inventario de datos

Qué datos maneja el sitio, según el código de esta rama al 24/12/2026. Sin datos personales reales. Los textos públicos salen de acá: si cambia el código, hay que revisar las dos cosas.

"Sin comprobar" quiere decir que el código no alcanza para saberlo; está también en [pendientes.md](pendientes.md).

## Datos del registro

Se guardan en PostgreSQL, tablas `usuarios` y `datos_registrados`. En el sitio los consulta solo el rol `ADMIN`, en "Registrados" (`server/routes/members.js`). Se borran cuando el ADMIN elimina la cuenta: no hay borrado automático por antigüedad.

| Dato | Para qué | Obligatorio | Detalle |
| --- | --- | --- | --- |
| Nombre y apellido | `finalidad` (lo define el dueño) | Sí | El nombre se repite en `usuarios.name` |
| DNI | `finalidad` | Sí | Cifrado con AES-256-GCM; se descifra al abrir la ficha |
| Fecha de nacimiento | `finalidad`, y saber si es menor | Sí | Sin cifrado propio |
| Dirección | `finalidad` | Sí | Sin cifrado propio |
| Celular | `finalidad` | Sí | Sin cifrado propio |
| Email | Iniciar sesión, y `finalidad` | Sí | Sin cifrado propio |
| Contraseña | Iniciar sesión | Sí | Solo el hash bcrypt |
| Nombre y celular del adulto | `finalidad` | Solo si es menor de 18 | Sin cifrado propio. No se pide su email ni se verifica su identidad |
| Consentimientos | Probar qué se aceptó | Automático | Versión de los textos, fechas y si consintió `TITULAR` o `ADULTO` |
| Autorización de fotos | Saber si se puede publicar | No | Fecha en que se dio y, si pasó, en que se retiró |

Un email repetido no crea otra cuenta ni cambia datos, y la respuesta es la misma. Nadie puede ver ni editar sus datos solo: se pide por email.

## Sesiones y seguridad

| Dato | Dónde | Quién accede | Cuánto dura |
| --- | --- | --- | --- |
| IP y navegador de cada sesión | Tabla `sesiones_refresco` | Quien tenga acceso a la base; el panel no los muestra | 7 días por defecto. Los vencidos los borra `cleanupExpiredRecords` al arrancar el servidor y cada 24 h si sigue activo |
| Identificador de sesiones cerradas | Tabla `jti_acceso_revocado` | Igual | Hasta que vence, más la limpieza |
| Secreto y códigos de verificación en dos pasos | Tablas `usuarios`, `codigos_totp_usados` y `codigos_respaldo_totp` | Igual | Solo cuentas que la activan. Secreto cifrado, códigos con hash |
| Auditoría: fecha, acción, IP, navegador, id y rol; email enmascarado si falla el inicio de sesión | Salida del servidor (`server/utils/auditLog.js`), que recibe el hosting | Sin comprobar | Sin comprobar. Eliminar una cuenta no la borra |
| Pedidos: método, dirección, resultado y duración, sin IP | Salida del servidor (morgan) | Sin comprobar | Sin comprobar |

## Fotos y contenido público

| Dato | Dónde | Quién accede | Cuánto dura |
| --- | --- | --- | --- |
| Fotos de publicaciones, galerías y etapas, con menores | Bucket S3 privado, servido por `/media` | Cualquier visitante, salvo las de borradores, que no se listan | Hasta que el equipo las borra. Las copias temporales de `/media` duran 1 hora |
| Epígrafes, textos y eventos | PostgreSQL | Cualquier visitante | Hasta que se borran |
| Fotos fijas de la portada y del contacto | Archivos de `client/public` | Cualquier visitante | Hasta un cambio de código y un nuevo despliegue |
| Nombre y celular de jefes y referentes | Código de `client/src/components` (enlaces de WhatsApp) | Cualquier visitante | Igual |

- Al procesar una foto subida se descartan los metadatos, incluida la ubicación.
- Suben y borran contenido general `ADMIN` y `EDITOR`; el de cada etapa, también su `COORDINATOR`.
- Eliminar una cuenta no toca las fotos: el sitio no relaciona cuentas con fotos ni frena la publicación si falta la autorización. Ese control es manual.
- Una misma foto puede estar en una publicación y en una galería. Borrarla solo de la galería no la saca de la publicación: hay que revisar los dos lugares.
- Si falla el borrado en el bucket, el archivo queda guardado y solo se anota un error en el servidor.

## En el navegador del visitante

La tabla pública sale de `client/src/lib/cookies.js`, y las duraciones de las cookies, de `server/config/cookies.js`.

| Nombre | Tipo | Para qué | Cuándo aparece | Cuánto dura |
| --- | --- | --- | --- | --- |
| `b11_csrf` | Cookie | Proteger formularios | Primera visita | 24 h |
| `b11_access` | Cookie | Sesión | Al iniciar sesión | 15 min (`ACCESS_TOKEN_TTL`) |
| `b11_refresh` | Cookie | Mantener la sesión | Al iniciar sesión | 7 días (`REFRESH_TOKEN_DAYS`) |
| `batallon11-dark-mode` | localStorage | Modo claro u oscuro | Primera visita | Hasta borrarla |
| `batallon11-sesion` | localStorage | Marca sin datos de que puede haber sesión | Al iniciar sesión | Hasta cerrarla o que venza |
| `batallon11-cookies` | localStorage | Elección del aviso, con fecha y versión | Al elegir | Se vuelve a preguntar a los 12 meses |

Si en producción se cambian `ACCESS_TOKEN_TTL` o `REFRESH_TOKEN_DAYS`, hay que corregir la tabla pública.

## A quién se envían

| Destinatario | Qué recibe | Cuándo |
| --- | --- | --- |
| Amazon Web Services | Base de datos, fotos, tráfico y registros del servidor | Siempre. Región us-east-2 (Estados Unidos) según el dueño: el repositorio no la fija |
| Google (mapa) | IP, datos del navegador y sus propias cookies | Solo si la persona acepta el contenido externo |
| WhatsApp, Instagram, Facebook, TikTok y Google Maps | Lo que envíe el navegador al abrir el enlace; WhatsApp, además, un mensaje ya escrito | Solo si la persona toca el enlace |
| Cloudflare Turnstile | Un código de verificación y la IP | Hoy no se usa: exige `TURNSTILE_ENFORCE=true` y el sitio no tiene el control. Si se activa, hay que cambiar los textos |

Las tipografías se sirven desde el sitio. No hay analítica ni publicidad.
