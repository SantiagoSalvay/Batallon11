# Inventario de datos

Qué datos maneja el sitio, según el código de esta rama al 27/12/2026. Sin datos personales reales. Los textos públicos salen de acá: si cambia el código, hay que revisar las dos cosas.

"Sin comprobar" quiere decir que el código no alcanza para saberlo; está también en [pendientes.md](pendientes.md).

## Datos de la cuenta

La cuenta es de una persona de 18 años o más. Tablas `usuarios` y `datos_registrados` de PostgreSQL.

| Dato | Para qué | Obligatorio | Detalle |
| --- | --- | --- | --- |
| Nombre y apellido | `finalidad` (lo define el dueño) | Sí | El nombre se repite en `usuarios.name` |
| DNI | `finalidad` | Sí | Cifrado con AES-256-GCM |
| Fecha de nacimiento | `finalidad`, y comprobar que es mayor de edad | Sí | Sin cifrado propio |
| Dirección | `finalidad` | Sí | Sin cifrado propio. Solo la ven la persona y el `ADMIN` |
| Celular | `finalidad` | Sí | Sin cifrado propio |
| Email | Iniciar sesión, y `finalidad` | Sí | Sin cifrado propio. No se puede cambiar desde el sitio |
| Contraseña | Iniciar sesión | Sí, salvo con Google | Solo el hash bcrypt. Con Google se guarda el de una contraseña al azar que nadie conoce |
| Identificador de Google (`googleSub`) | Reconocer la cuenta de Google | No | Solo si usó Google. La cuenta se crea con nombre y email; si no carga sus datos, se borra a los 30 días. No se guardan sus tokens. No hay forma de desvincularlo sin eliminar la cuenta |
| Consentimientos | Probar qué se aceptó | Automático | Versión de los textos, fechas y quién consintió |
| Identificador público (`idPublico`) | Nombrar la cuenta en direcciones y respuestas sin mostrar el número interno | Automático | UUID al azar: no sale de ningún dato de la persona. También lo tienen las personas anotadas, publicaciones, fotos de galería y eventos. No reemplaza a los permisos |

**Cuentas viejas.** Antes se podía crear una cuenta a nombre de un menor. Esas cuentas se conservan, con el nombre y el celular del adulto responsable y la autorización de fotos en `datos_registrados`. El formulario actual ya no escribe esas columnas. El ADMIN las ve marcadas para revisar, y no pueden anotar personas ni corregir sus datos: tienen que escribir al batallón.

## Verificación del adulto

Tablas `verificaciones_identidad` y `fotos_dni`. Se borran en cascada con la cuenta. Es un control interno, no una comprobación oficial de identidad.

| Dato | Obligatorio | Detalle |
| --- | --- | --- |
| Foto del DNI del adulto | No: se puede mostrar en persona | Bytes cifrados con AES-256-GCM en la base, sin metadatos. No va al bucket ni al disco, y `/media` no la puede servir. Muestra todo lo impreso de ese lado: en algunas versiones, también el domicilio o la huella. Esos datos no se extraen ni se usan |
| Estado, método, fechas y quién decidió | Automático | Quedan después de borrar la foto |
| Resultado automático y qué datos difieren | Automático, si hay foto | Solo los nombres de los datos ("apellido"), nunca lo que decía el código. Si se aprueba con foto, quedan guardados |
| Motivo para pedir otra foto | Lo elige el ADMIN | De una lista fija |
| Permiso para usar la foto | Sí, para subirla | Fecha y versión de los textos |

- El código se lee en el servidor con `zxing-wasm`, sin servicios externos. No se guarda su contenido ni el número de trámite. En la tarjeta sin chip el código está en el frente (PDF417, Disp. 902/2021 y 214/2023). En el DNI con chip, desde febrero de 2026, está en el dorso (QR, Disp. 55/2026) y su contenido no está publicado: casi siempre queda "No se pudo leer". El orden de los datos tampoco es oficial en la tarjeta. Nunca aprueba ni rechaza solo.
- **Cuándo se borra la foto:** al aprobar, al pedir otra, al verificar en persona, si la familia la reemplaza, elige mostrarla en persona o corrige su nombre, DNI o fecha de nacimiento, y al eliminar la cuenta. Si nadie decide en 30 días, deja de poder verse y la borra la limpieza que corre al arrancar el servidor y cada 24 h si sigue activo.
- **Copias de respaldo:** si la base las tiene, pueden conservar la foto cifrada hasta que venzan. Sin comprobar.
- **Aprobación:** quien fue aprobado (`aprobadoEn`) aparece para coordinadores, asistencia y planilla. Si después el adulto cambia sus datos, la cuenta se verifica de nuevo, pero los ya aprobados siguen. Excepción: si cambia el DNI de una persona anotada (un chico o el adulto) y la cuenta no está verificada, esa persona pierde la aprobación y sale de las listas hasta que se verifique la cuenta. Corregir solo el nombre o la fecha no la saca.

## Personas anotadas

Hijas, hijos o el propio titular. Se borran en cascada cuando el ADMIN elimina a la persona o la cuenta. No hay borrado automático por antigüedad.

| Dato | Tabla | Obligatorio | Detalle |
| --- | --- | --- | --- |
| Nombre, apellido y fecha de nacimiento | `integrantes` | Sí | Sin cifrado propio. La edad se calcula, no se guarda |
| DNI | `integrantes` | Sí | Cifrado con AES-256-GCM |
| Huella del DNI (`dniHuella`) | `integrantes` | Automático | HMAC-SHA256. Sirve para encontrar repetidos sin descifrar. Nunca sale en una respuesta |
| Vínculo del adulto | `integrantes` | Sí, salvo el titular | Madre, padre, tutor u otro. No se comprueba |
| Etapa | `integrantes` | Automático | Según la edad; la cambia solo el ADMIN |
| Contacto de emergencia: nombre, vínculo y celular | `integrantes` | No | Es un dato de otra persona, que no consiente en el sitio. Sin cifrado propio |
| Autorización de fotos | `integrantes` | No | Por persona: fecha en que se dio, versión del texto y fecha de retiro |
| Baja | `integrantes` | No | Fecha. Sale de las listas y se conserva todo, también la ficha de salud |
| **Ficha de salud** (dato sensible): alergias, condiciones, medicación, alimentación, obra social y afiliado, qué hacer en una emergencia, observaciones | `fichas_salud` | No | Un solo bloque cifrado con AES-256-GCM. Consentimiento propio, con fecha, versión y quién lo dio. Al retirarlo se borra la fila |
| Asistencia: sábado, etapa, presente o ausente, quién la cargó | `listas_asistencia` y `asistencias` | La carga el equipo | Sin cifrado propio. La familia no la ve en el sitio |

Aunque la persona esté de baja, la familia puede retirar desde el sitio el permiso de salud, que borra la ficha, y el de fotos. No puede corregir sus datos ni volver a dar los permisos. El panel no permite al ADMIN borrar solo la ficha de salud, asentar el retiro de fotos de una persona anotada, ni corregir datos o el email de una cuenta: solo puede eliminar.

## Quién ve qué

El servidor lo controla en cada pedido.

| Dato | Su familia | Coordinador de la etapa | Editor y encargado de uniformes | ADMIN |
| --- | --- | --- | --- | --- |
| Foto del DNI del adulto | Solo antes de enviarla | No | No | Sí, mientras está en revisión |
| Estado de la verificación | Sí, sin el resultado automático | No | No | Sí |
| Nombre, edad, DNI y contactos | Sí | Solo personas activas de su etapa y ya aprobadas | No | Sí |
| Ficha de salud | Sí | Solo personas activas de su etapa | No | Sí |
| Autorización de fotos | Sí | Solo personas activas de su etapa | No | Sí |
| Dirección | Sí | No | No | Sí |
| Asistencia | No | Solo de su etapa | No | Sí |
| Lista para imprimir: nombre, DNI, edad y contactos, sin salud | No | Solo de su etapa | No | Sí |
| Posible repetido | No | No | No | Sí |
| Planilla de Google | No | No | No | Quienes tengan acceso en Google: lo controla el dueño, no el sitio |

El encargado de uniformes (rol `UNIFORMS`) solo entra a la pantalla Uniformes del panel. No ve cuentas ni personas anotadas.

Si una persona cambia de etapa, quien coordina la nueva ve también su asistencia anterior. Quien tenga acceso a la base ve lo que no está cifrado.

## Si se pierde `TOTP_ENCRYPTION_KEY`

Con esa clave se cifran los DNI, las fotos del DNI, las fichas de salud y los secretos de verificación en dos pasos, y se calcula la huella del DNI. **Si se pierde o se cambia, los DNI y las fichas guardados no se pueden recuperar.** Las huellas nuevas tampoco coinciden con las viejas: deja de funcionar el aviso de posible repetido y el control de DNI ya anotado en la misma cuenta. No hay ninguna herramienta para cambiarla. El dueño tiene que guardar una copia en un lugar seguro, fuera del repositorio.

## Sesiones y seguridad

| Dato | Dónde | Quién accede | Cuánto dura |
| --- | --- | --- | --- |
| IP y navegador de cada sesión | Tabla `sesiones_refresco` | Quien tenga acceso a la base; el panel no los muestra | 7 días por defecto. Los vencidos los borra `cleanupExpiredRecords` al arrancar el servidor y cada 24 h si sigue activo |
| Identificador de sesiones cerradas y de ingresos y registros ya usados, con Google o sin él | Tabla `jti_acceso_revocado` | Igual | Hasta que vence, más la limpieza |
| Secreto y códigos de verificación en dos pasos | Tablas `usuarios`, `codigos_totp_usados` y `codigos_respaldo_totp` | Igual | Solo cuentas que la activan. Secreto cifrado, códigos con hash |
| Auditoría: fecha, acción, IP, navegador, rol e ids; email enmascarado si falla el inicio de sesión. Incluye abrir una ficha o la foto de un DNI, verificar una cuenta, actualizar la planilla desde el panel, imprimir, cambiar de etapa, guardar asistencia, cambiar la sección Uniformes (sin el texto) y borrar. Los ids son los números internos | Salida del servidor (`server/utils/auditLog.js`), que recibe el hosting | Sin comprobar | Sin comprobar. Eliminar una cuenta no la borra |
| Pedidos: método, dirección, resultado y duración, sin IP. La dirección se anota sin parámetros: el código que manda Google no queda | Salida del servidor (morgan) | Sin comprobar | Sin comprobar |

## Fotos y contenido público

| Dato | Dónde | Quién accede | Cuánto dura |
| --- | --- | --- | --- |
| Fotos de publicaciones, eventos, galerías y etapas, con menores | Bucket S3 privado, servido por `/media` | Cualquier visitante, salvo las de borradores, que no se listan | Hasta que el equipo las borra. Las copias temporales de `/media` duran 1 hora |
| Epígrafes, textos y eventos | PostgreSQL | Cualquier visitante | Hasta que se borran |
| Texto de Uniformes, si está habilitado, quién lo cambió y cuándo | Tabla `ajustes_uniformes` (una sola fila) | El texto habilitado, las familias con cuenta. El borrador, quién y cuándo, solo `UNIFORMS` y `ADMIN` | Hasta que se cambia. No es un dato de las familias |
| Fotos fijas: la grupal, con menores (portada, `/iniciar-sesion`, `/registro` y la vista previa de los enlaces), y la del contacto | Archivos de `client/public` | Cualquier visitante | Hasta un cambio de código y un nuevo despliegue |
| Nombre y celular de jefes y referentes | Código de `client/src/components` (enlaces de WhatsApp) | Cualquier visitante | Igual |

- Al procesar una foto subida se descartan los metadatos, incluida la ubicación.
- Suben y borran contenido general `ADMIN` y `EDITOR`; el de cada etapa, también su `COORDINATOR`.
- Eliminar una cuenta no toca las fotos: el sitio no relaciona cuentas ni personas anotadas con fotos ni frena la publicación si falta la autorización. Ese control es manual.
- Una misma foto puede estar en una publicación y en una galería. Borrarla solo de la galería no la saca de la publicación: hay que revisar los dos lugares.
- Si falla el borrado en el bucket, el archivo queda guardado y solo se anota un error en el servidor.

## En el navegador del visitante

La tabla pública sale de `client/src/lib/cookies.js`, y las duraciones de las cookies, de `server/config/cookies.js`.

| Nombre | Tipo | Para qué | Cuándo aparece | Cuánto dura |
| --- | --- | --- | --- | --- |
| `b11_csrf` | Cookie | Proteger formularios | Primera visita | 24 h |
| `b11_access` | Cookie | Sesión | Al iniciar sesión | 15 min (`ACCESS_TOKEN_TTL`) |
| `b11_refresh` | Cookie | Mantener la sesión | Al iniciar sesión | 7 días (`REFRESH_TOKEN_DAYS`) |
| `b11_callback` | Cookie, httpOnly, cifrada, `SameSite=Strict` | Recordar a qué página volver después de entrar: un identificador al azar y una página interna de una lista fija | Al abrir `/iniciar-sesion` o `/registro` | 30 min; se borra antes al entrar con contraseña o registrarse |
| `b11_google` | Cookie, httpOnly, cifrada | Asegurar la ida y vuelta con Google (`state`, `nonce`, PKCE, la página a la que volver y, al vincular, el id de la cuenta) | Al tocar el botón de Google | 10 min; se borra al volver |
| `batallon11-dark-mode` | localStorage | Modo claro u oscuro | Primera visita | Hasta borrarla |
| `batallon11-sesion` | localStorage | Marca sin datos de que puede haber sesión | Al iniciar sesión | Hasta cerrarla o que venza |
| `batallon11-cookies` | localStorage | Elección del aviso, con fecha y versión | Al elegir | Se vuelve a preguntar a los 12 meses |

Si en producción se cambian `ACCESS_TOKEN_TTL` o `REFRESH_TOKEN_DAYS`, hay que corregir la tabla pública.

## A quién se envían

| Destinatario | Qué recibe | Cuándo |
| --- | --- | --- |
| Amazon Web Services | Base de datos, fotos, tráfico y registros del servidor | Siempre. Región us-east-2 (Estados Unidos) según el dueño: el repositorio no la fija |
| Google (ingreso) | Al tocar el botón: IP, datos del navegador, sus cookies y el aviso de que la persona quiere entrar a este sitio. Después el servidor canjea un código con Google. **Devuelve** nombre, apellido, email e identificador. No se le mandan datos de los chicos | Solo si la persona toca el botón de Google |
| Google (planilla) | Ver [abajo](#planilla-de-google) | Solo si están cargadas `GOOGLE_SHEET_ID`, `GOOGLE_SHEETS_EMAIL` y `GOOGLE_SHEETS_KEY`, y solo en `production` |
| Google (mapa) | IP, datos del navegador y sus propias cookies | Solo si la persona acepta el contenido externo |
| WhatsApp, Instagram, Facebook, TikTok y Google Maps | Lo que envíe el navegador al abrir el enlace; WhatsApp, además, un mensaje ya escrito | Solo si la persona toca el enlace |
| Cloudflare Turnstile | Un código de verificación y la IP | Hoy no se usa: exige `TURNSTILE_ENFORCE=true` y el sitio no tiene el control. Si se activa, hay que cambiar los textos |

Las tipografías se sirven desde el sitio. No hay analítica ni publicidad.

## Planilla de Google

Opcional. Es una copia de parte de la base en una planilla del dueño, solo para la administración. La escribe el servidor con una cuenta de servicio.

| Hojas | Qué llevan |
| --- | --- |
| Resumen | Cantidades y porcentaje de asistencia por etapa |
| Chicos (por etapa) y Sin etapa | Nombre, apellido, DNI, fecha de nacimiento, edad, adulto responsable, vínculo, celular, nombre y celular del contacto de emergencia, y "Ver ficha en el sitio" si hay algo en la ficha de salud. "Sin etapa" suma fecha de inscripción, autorización de fotos y otra etapa por edad |
| Inscripciones (por etapa) | Nombre, apellido, fecha, quién lo anotó, activo o baja, autorización de fotos y si le corresponde otra etapa. Incluye a los de baja |
| Asistencia (por etapa y año) | Nombre, apellido, presentes, porcentaje y cada sábado. Las de años anteriores incluyen a quienes estuvieron en esa etapa, aunque estén de baja |

- **No lleva** dirección, email, detalle de salud, fotos, ni datos de la verificación. El aviso "Ver ficha en el sitio" no dice qué hay, pero sí que hay algo sobre la salud de esa persona.
- El DNI va **sin el cifrado del sitio**: lo lee cualquiera que pueda abrir la planilla.
- El sitio lee los identificadores, los nombres y las protecciones de las hojas, nunca las celdas. Solo escribe en las hojas que creó.
- Lo eliminado en el sitio sale de la planilla. Si Google falla, queda pendiente hasta el próximo cambio, la limpieza diaria o que la administración abra el Inicio del panel. El historial de versiones de Google y las copias que haga alguien pueden conservarlo.
- En qué país guarda Google la planilla: sin comprobar.
