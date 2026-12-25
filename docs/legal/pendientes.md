# Pendientes legales

Los textos son borradores: los tiene que revisar un abogado antes de publicarlos. Normas consultadas el **24/12/2026** en fuentes oficiales.

## 1. Lo que tiene que hacer el dueño

**Completar `shared/legal.json`.** Después, poner `registroAbierto` en `true`: hasta entonces no se publican el registro, `/privacidad`, `/terminos` ni `/imagenes`. Con el registro abierto, el build falla mientras falte algo. Cada dato se muestra después de dos puntos, así que conviene una frase corta que se entienda sola.

| Clave | Qué poner |
| --- | --- |
| `responsable` | Nombre legal de la persona o entidad que responde por los datos. Si el batallón no tiene personería, puede ser la obra o parroquia: confirmarlo con ella |
| `cuit` | "No tiene", confirmado por el dueño. Consultar si puede figurar así como responsable |
| `domicilio` | Calle, número, localidad y provincia |
| `emailDatos` | Un email que alguien lea seguido: hay plazos de 5 días hábiles y 10 días corridos. Confirmar si contacto@batallon11.com recibe correo |
| `finalidad` | Para qué se usan los datos, sin "etc.". También se muestra en el registro |
| `quienesVen` | Roles, no nombres. En el sitio los ven la administración (todo, incluida la foto del DNI) y quienes coordinan la etapa de cada chico (DNI, contactos, salud y asistencia, sin la dirección ni la foto) |
| `conservacion` | Un plazo concreto. El sitio no borra solo: alguien tiene que hacerlo |
| `autorizacionFotos` | Si las familias firman hoy una autorización, y cómo |

**Confirmar compromisos que toman los textos.** Si alguno no se va a cumplir, hay que cambiar el texto:

- El criterio para elegir fotos de `/imagenes` (sin nombre completo de menores, respetar a quien no quiere aparecer) es una propuesta.
- Quitar una foto dentro de los 5 días hábiles. Hay que revisar publicaciones, galerías y redes. Las fotos fijas (portada, ingreso, registro, vista previa de los enlaces y contacto) necesitan un cambio de código: decidir quién lo hace en ese plazo. Conviene confirmar que hay autorización para la foto grupal, donde aparecen menores.
- Ante un pedido, confirmar la identidad con los datos ya registrados, sin pedir foto del DNI.
- El borrado definitivo de una persona o de una cuenta lo hace la administración a mano. Alguien tiene que revisar cada tanto a quienes están de baja y cumplir el plazo de `conservacion`, también para las fichas de salud.
- Definir cómo se cumplen los pedidos que el panel no resuelve: corregir el email de una cuenta, los datos de una cuenta vieja, y borrar solo la ficha de salud o asentar el retiro de la autorización de fotos cuando la familia no puede entrar. Los textos ofrecen pedirlo por email, así que alguien tiene que poder hacerlo. El [manual](../manual/manual.md) explica los caminos posibles.
- Revisar "Por verificar" seguido: a los 30 días la foto se borra y hay que pedirla de nuevo. Definir quién mira los DNI.
- Si se conecta la planilla, mantenerla en "Restringido", revisar quién tiene acceso y decidir qué hacer con su historial de versiones cuando se elimina a alguien. Los pasos están en [guia-planilla.md](../guia-planilla.md).
- Cuidar las listas impresas: tienen DNI y celulares. Definir quién las guarda y cuándo se destruyen.
- Avisar a cada coordinador que no puede compartir lo que ve en las fichas, ni sacarles capturas.
- Guardar una copia segura de `TOTP_ENCRYPTION_KEY`: si se pierde o se cambia, los DNI y las fichas de salud no se recuperan, y deja de funcionar la detección de repetidos (ver [inventario.md](inventario.md)).
- Revisar las fotos ya publicadas: el sitio no comprueba si hay autorización.

**Trámites y controles:**

- Inscribir al responsable y después la base de datos ante la AAIP, si el abogado confirma que corresponde (sección 3).
- Confirmar en AWS la región, el contrato de datos vigente, las copias de seguridad de la base y cuándo vencen (pueden conservar fotos de DNI y datos ya eliminados), y **qué registros técnicos se guardan y por cuánto tiempo**. `/privacidad` no promete un plazo e invita a preguntarlo: cuando se sepa, conviene escribirlo ahí.
- Definir quién contesta los pedidos y llevar un registro de fechas.
- Confirmar que jefes y referentes aceptaron que se publiquen su nombre y su celular.
- Revisar las cuentas viejas a nombre de menores, que el panel marca. El sitio no las borra ni las pasa a la cuenta del adulto.
- Decidir qué hacer con las cuentas anteriores a estos textos: no tienen registrada la aceptación de los términos ni la versión.

## 2. Dudas para el abogado

1. **Responsable.** ¿Quién debe figurar si el batallón no tiene personería jurídica propia?
2. **Estados Unidos.** No está en la lista de países adecuados. ¿Alcanza con el consentimiento expreso (Decreto 1558/2001, art. 12), hacen falta cláusulas modelo con AWS, o las dos cosas? ¿Sirven las condiciones de AWS? Por decisión del dueño, el formulario de registro ya no lo nombra ni tiene una casilla aparte: solo lo dice `/privacidad`, que se acepta junto con los términos. ¿Alcanza?
3. **Religión.** Pertenecer a un movimiento religioso, ¿revela convicciones religiosas? El art. 7 de la Ley 25.326 restringe esos datos, pero permite a la Iglesia Católica y a las asociaciones religiosas llevar un registro de sus miembros. ¿Le cabe esa excepción al responsable?
4. **Consentimiento de menores.** La cuenta es de un mayor de 18, y la administración lo comprueba con su DNI, por foto o en persona. El vínculo con el chico es solo lo que declara (también puede elegir "otro"). La Resolución 4/2019 pide esfuerzos razonables para comprobarlo. ¿Alcanza la casilla, o hay que confirmar por teléfono o en papel? ¿Cómo se considera la opinión de un adolescente?
5. **Fotos.** ¿Alcanza la firma de un solo progenitor? ¿Alcanza la casilla de cada chico en "Mi familia" o hace falta el papel? ¿Qué se hace con las fotos ya publicadas sin autorización y con las de grupo cuando se niega una sola familia?
6. **Retiro de la autorización.** El art. 55 del Código dice que es libremente revocable; el art. 31 de la Ley 11.723 habla de revocar "resarciendo daños y perjuicios". Los textos no mencionan ningún costo. ¿Está bien?
7. **Quitar fotos.** ¿Corresponde el plazo de 5 días hábiles de la supresión de datos, o conviene uno menor para menores?
8. **Necesidad de los datos.** ¿Se justifica pedir DNI a todos y dirección al adulto, según la finalidad que defina el dueño? ¿Y que quienes coordinan vean el DNI y puedan imprimirlo?
9. **Conservación.** ¿Cuánto guardar los datos, los consentimientos, los papeles firmados y los registros técnicos? Al eliminar una cuenta se borra también la prueba del consentimiento.
10. **Registros técnicos.** Eliminar la cuenta no los borra. ¿Está bien explicado?
11. **Cookies.** No encontramos en las fuentes consultadas una norma argentina específica sobre avisos de cookies. El aviso se hizo por criterio propio. ¿Hay alguna obligación más?
12. **Términos.** ¿Hace falta indicar jurisdicción o alguna regla de defensa del consumidor? No se incluyó ninguna. ¿Cómo avisar un cambio importante a quienes ya tienen cuenta?
13. **Autorización en papel.** Revisar [autorizacion-imagen.md](autorizacion-imagen.md), en especial la vigencia y el uso en redes.
14. **Salud de menores.** Es un dato sensible (Ley 25.326, art. 2). El art. 7 dice que nadie está obligado a darlos y que solo se tratan por razones de interés general autorizadas por ley o con fines estadísticos o científicos; el art. 8 habilita a establecimientos y profesionales de la salud, y el batallón no lo es. ¿Cuál es la base legal para guardar la ficha? ¿Alcanza el consentimiento expreso del adulto, que hoy es opcional y se puede retirar? ¿Se puede tener en un sitio web o conviene el papel?
15. **Un solo progenitor.** ¿Alcanza con que consienta uno para anotar al chico y cargar su salud, o hacen falta los dos? ¿Qué se hace si el otro se opone, o si los dos lo anotan con datos distintos? ¿Puede hacerlo quien elige el vínculo "otro"?
16. **Opinión del adolescente.** ¿Desde qué edad tiene que participar en la decisión sobre su ficha de salud? ¿Qué pasa con el consentimiento del adulto cuando cumple 18?
17. **Conservación de fichas y asistencia.** ¿Cuánto guardarlas, sobre todo las de quien se dio de baja? Hoy la baja conserva la ficha de salud, y la familia la puede borrar después desde "Mi familia". ¿Está bien, o la baja debería borrarla? ¿Hay que conservar algo por si hubo un accidente?
18. **Prueba del consentimiento de salud.** Al retirarlo se borra la ficha junto con la fecha y la versión aceptada. En los registros técnicos queda solo que se guardó y se borró. ¿Alcanza?
19. **Contacto de emergencia.** Es un dato de otra persona, que carga la familia. ¿Alcanza con pedirle que le avise?
20. **Ingreso con Google.** Si la persona toca el botón, Google sabe que quiere entrar al sitio de un batallón salesiano, y manda su nombre, email e identificador. ¿Es una transferencia internacional que necesite algo más que el aviso de `/privacidad` y `/cookies`? La cuenta se crea al volver de Google, antes de marcar la casilla de los términos, que se pide al cargar los datos; debajo del botón hay un aviso con el enlace a `/privacidad`. ¿Alcanza? Hoy no se puede desvincular Google sin eliminar la cuenta.
21. **Posible repetido.** Si dos cuentas anotan el mismo DNI, el panel se lo marca al ADMIN y no se avisa a las familias; `/privacidad` lo explica. ¿Está bien, en especial si hay un conflicto entre los padres?
22. **Foto del DNI.** ¿Es proporcionado pedirla para comprobar que el adulto es mayor de edad, si también se puede mostrar en persona? ¿Alcanza con ver el DNI, sin guardar la foto ni un rato? La foto muestra también otros datos de ese lado, en algunas versiones el domicilio o la huella: ¿hay que pedir que los tapen? ¿Están bien los 30 días como máximo, el permiso con una casilla y lo que queda guardado después?
23. **Qué prueba la verificación.** Comprueba a ojo que hay un DNI de un adulto con esos datos, no que sea de quien lo sube ni su vínculo con el chico. ¿Alcanza como "esfuerzo razonable" de la Resolución 4/2019? Los textos dicen que no es una comprobación oficial.
24. **Datos en Google.** La planilla lleva nombre, DNI, fecha de nacimiento y contactos de menores a los servidores de Google. ¿Qué contrato o cláusulas hacen falta, y sirve una cuenta de Google común o tiene que ser de Google Workspace? ¿Alcanza con informarlo en `/privacidad` o necesita un consentimiento propio? El formulario de registro no nombra a Google.
25. **Aviso de salud en la planilla.** "Ver ficha en el sitio" no dice qué tiene la persona, pero indica que hay algo. ¿Es un dato de salud? ¿Conviene sacarlo?
26. **Conservación en copias.** Las copias de respaldo de AWS y el historial de versiones de Google pueden conservar datos ya eliminados. ¿Alcanza con avisarlo, o hay que borrar también ahí dentro del plazo de la ley?

## 3. Inscripción ante la AAIP

- La Ley 25.326 (arts. 3 y 21) pide inscribir las bases privadas "destinadas a dar informes". El Decreto 1558/2001 (art. 1) incluye las que exceden el uso exclusivamente personal, y la AAIP aclara que [también abarca los usos internos](https://www.argentina.gob.ar/aaip/datospersonales/responsables/basesainformar). Por eso **parece corresponder**; lo confirma el abogado.
- Es gratis, no vence y se hace por Trámites a Distancia (TAD), con clave fiscal nivel 2 o superior.
- Primero se [inscribe al responsable](https://www.argentina.gob.ar/servicio/inscribir-un-responsable-de-bases-de-datos-personales-privadas), que tiene que adjuntar el estatuto o contrato social. Después se [registra la base](https://argentina.gob.ar/aaip/datospersonales/registrar-bases-privadas) con el número que da el primer trámite. Si cambia algo de lo declarado, hay que actualizarlo.
- La base ahora incluye datos de menores, salud y asistencia. Al inscribirla hay que declarar qué datos tiene: confirmar con el abogado cómo se informan los datos sensibles y si exigen medidas de seguridad propias.
- Falta saber qué documento se adjunta si el responsable no tiene estatuto.
- No se hizo ningún trámite, y los textos no dicen que la base esté inscripta.

## 4. Normas consultadas

| Norma | Estado y qué confirma |
| --- | --- |
| [Ley 25.326](https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/actualizacion) ([cambios](https://servicios.infoleg.gob.ar/infolegInternet/verVinculos.do?modo=2&id=64790)) | Vigente: InfoLEG no registra derogación. Datos sensibles (2 y 7), información previa (6), datos de salud (8), transferencia (12), acceso en 10 días corridos y gratis cada seis meses (14), corrección y supresión en 5 días hábiles (16), inscripción (21) |
| [Decreto 1558/2001](https://servicios.infoleg.gob.ar/infolegInternet/anexos/70000-74999/70368/texact.htm) ([cambios](https://servicios.infoleg.gob.ar/infolegInternet/verVinculos.do?modo=2&id=70368)) | Vigente, con modificaciones: InfoLEG no registra derogación. Consentimiento revocable (5), consentimiento expreso para transferir (12), pedidos sin fórmulas y por medios electrónicos (14) |
| Resolución AAIP 14/2018: [Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/179914/20180309) e [InfoLEG](https://servicios.infoleg.gob.ar/infolegInternet/anexos/305000-309999/307621/norma.htm) | InfoLEG no registra cambios. El texto obligatorio (art. 3) se copió literal y es idéntico en las dos fuentes |
| [Resolución AAIP 132/2018](https://servicios.infoleg.gob.ar/infolegInternet/anexos/315000-319999/315502/norma.htm) | Inscripción por TAD y gratuita |
| [Resolución AAIP 4/2019](https://servicios.infoleg.gob.ar/infolegInternet/anexos/315000-319999/318874/norma.htm) y su [anexo](https://servicios.infoleg.gob.ar/infolegInternet/anexos/315000-319999/318874/res4AAIP.pdf) | InfoLEG no registra cambios. Criterio 5: el menor puede consentir según su desarrollo; si no, consiente quien ejerce la responsabilidad parental, con esfuerzos razonables para verificarlo |
| [Código Civil y Comercial](https://servicios.infoleg.gob.ar/infolegInternet/anexos/235000-239999/235975/texact.htm) | Arts. 25, 26 y 639 (menores y autonomía progresiva), 53 (imagen), 55 (el consentimiento no se presume y es revocable), 641 y 645 (actos de uno o de ambos progenitores) |
| [Ley 11.723, art. 31](https://servicios.infoleg.gob.ar/infolegInternet/anexos/40000-44999/42755/texact.htm) | Consentimiento expreso para comerciar un retrato fotográfico, y excepciones |
| [Ley 26.061](https://servicios.infoleg.gob.ar/infolegInternet/anexos/110000-114999/110778/texact.htm) | Arts. 3, 10, 22 y 24: interés superior, vida privada, dignidad e imagen, y derecho a ser oídos |
| [Disposición 60/2016](https://servicios.infoleg.gob.ar/infolegInternet/anexos/265000-269999/267922/texact.htm), modificada por la [Resolución 34/2019](https://www.boletinoficial.gob.ar/detalleAviso/primera/202373/20190226) | Contratos modelo y lista de países adecuados. Estados Unidos no figura |
| [Resolución AAIP 198/2023](https://www.boletinoficial.gob.ar/detalleAviso/primera/296189/20231018) | Suma las cláusulas modelo de la Red Iberoamericana |
| [Resolución AAIP 188/2026](https://www.argentina.gob.ar/normativa/nacional/norma-432523/texto) | Vigente desde el 25/11/2026. Suma las cláusulas del Convenio 108. No cambia la lista de países ni reemplaza las anteriores: la AAIP dice que [se agregan a las de 2023](https://www.argentina.gob.ar/noticias/la-aaip-aprobo-las-clausulas-contractuales-modelo-del-comite-del-convenio-108-del-consejo) |
| [Resolución AAIP 47/2018](https://servicios.infoleg.gob.ar/infolegInternet/anexos/310000-314999/312662/norma.htm) | Medidas de seguridad recomendadas, "de modo referencial": acceso, respaldo, destrucción e incidentes, entre otras |
| [Ley 27.834](https://www.argentina.gob.ar/normativa/nacional/norma-433557/texto) | Es la última norma vinculada a la Ley 25.326 (21/12/2026). Trata de apuestas en línea; no afecta al sitio |

También se usaron páginas de la AAIP sobre [derechos](https://www.argentina.gob.ar/aaip/datospersonales/derechos), [obligaciones](https://www.argentina.gob.ar/aaip/datospersonales/responsables/obligaciones) y [transferencias](https://www.argentina.gob.ar/transferencias-internacionales), y una del Ministerio de Justicia que dice que [las imágenes son datos personales](https://www.argentina.gob.ar/justicia/convosenlaweb/situaciones/riesgos-de-subir-fotos-de-mis-hijos-e-hijas-a-las-redes-sociales).

## 5. Lo que no se pudo confirmar

- **Reforma de la Ley 25.326.** Hay proyectos en el Congreso. Según el buscador, el expediente 3862-D-2026 tiene dictamen de comisión del 2/10/2026, pero la página de Diputados rechazó la consulta y no pudimos leerlo. No encontramos ninguna ley publicada que la reemplace. Volver a mirar antes de publicar.
- **AWS.** Región, copias de seguridad, registros y contrato no surgen del código. Los textos afirman que los datos están en Estados Unidos porque lo informó el dueño, y no dicen nada de copias de seguridad.
- **Normas de Córdoba.** No se investigaron.
