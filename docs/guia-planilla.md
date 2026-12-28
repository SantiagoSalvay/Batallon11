# Guía: conectar la planilla de Google

Es para el dueño del sitio. Es opcional: sin estas claves todo funciona igual y el panel dice "Planilla sin conectar".

Cuando está conectada, el sitio copia ahí a los chicos por etapa, las inscripciones y la asistencia. **Tiene datos de menores**: hacé estos pasos vos, desde una computadora, y no compartas la planilla con nadie más que la administración.

Vas a crear una "cuenta de servicio": un usuario automático de Google con el que el sitio escribe en la planilla. No es la misma clave que la de "Entrar con Google".

Los nombres de los menús pueden cambiar un poco. Pasos comprobados en la documentación de Google y de Amazon el 24/12/2026.

## Paso 1. Activar Google Sheets

1. Entrá a [console.cloud.google.com](https://console.cloud.google.com/) con la cuenta de Google del batallón.
2. Arriba, elegí el proyecto "Batallón 11". Si no existe, creá uno con **Proyecto nuevo**.
3. En el menú, andá a **APIs y servicios > Biblioteca** y buscá **Google Sheets API**.
4. Abrila y tocá **Habilitar**. [No tiene costo](https://developers.google.com/workspace/sheets/api/limits?hl=es).

## Paso 2. Crear la cuenta de servicio

1. En el menú, andá a **IAM y administración > Cuentas de servicio**.
2. Tocá **Crear cuenta de servicio** y ponele "Planilla del sitio".
3. Tocá **Listo**. No le asignes ningún rol: [no hace falta](https://developers.google.com/workspace/guides/create-credentials?hl=es).
4. Copiá su email. Termina en `.iam.gserviceaccount.com`.

## Paso 3. Bajar la clave

1. Tocá el email de esa cuenta y abrí la pestaña **Claves**.
2. Tocá **Agregar clave > Crear clave nueva**, elegí **JSON** y tocá **Crear**.

Se baja un archivo. **Quien lo tenga puede leer y cambiar la planilla.** No lo mandes por chat ni por email, y no lo subas a Drive ni al código. No se puede volver a bajar: si lo perdés, creás otra clave.

**Si Google no te deja crear la clave:** puede ser la regla `iam.disableServiceAccountKeyCreation`. Viene activada en [las organizaciones creadas desde el 3 de mayo de 2024](https://docs.cloud.google.com/resource-manager/docs/secure-by-default-organizations), por ejemplo si la cuenta es de Google Workspace. Tenés dos caminos:

- Pedirle a quien administra la organización que [exceptúe solo este proyecto](https://docs.cloud.google.com/iam/docs/keys-create-delete?hl=es). No conviene apagar la regla para todos.
- Crear el proyecto con una cuenta de Google común del batallón, donde diga **Sin organización**.

## Paso 4. Compartir solo esa planilla

1. Abrí la planilla y tocá **Compartir**.
2. Pegá el email de la cuenta de servicio, elegí **Editor**, desmarcá **Notificar a las personas** y tocá **Compartir**.
3. Volvé a **Compartir**. En **Acceso general** tiene que decir **Restringido**.
4. En esa misma ventana, abrí **Configuración** y [desmarcá que los editores puedan cambiar los permisos y compartir](https://support.google.com/drive/answer/2494893?hl=es&co=GENIE.Platform%3DDesktop).
5. Revisá la lista de personas. Solo tiene que estar la administración: Google no permite ocultarle una hoja a quien puede abrir la planilla.

Compartí la planilla, no una carpeta. Si está dentro de una carpeta compartida, sacala: quien ve la carpeta puede ver la planilla.

## Paso 5. Juntar los tres datos

Abrí el archivo de la clave con el Bloc de notas.

| Nombre | De dónde sale |
| --- | --- |
| `GOOGLE_SHEET_ID` | De la dirección de la planilla: lo que está entre `/d/` y `/edit`. No es el número que sigue a `gid=` |
| `GOOGLE_SHEETS_EMAIL` | Del archivo: lo que está entre comillas después de `client_email` |
| `GOOGLE_SHEETS_KEY` | Del archivo: lo que está entre comillas después de `private_key`, entero. Empieza con `-----BEGIN PRIVATE KEY-----`. Copialo con los `\n` que tiene adentro y sin las comillas |

## Paso 6. Cargarlos en Amplify

1. Entrá a Amplify, abrí el sitio y andá a **Environment variables**.
2. Por cada dato: **Add > Manual**, el nombre en **Key**, el valor en **Value**, y marcá **Secret**.
3. Dejá elegido **solo `production`**. Así la vista previa nunca escribe en la planilla real.
4. Tocá **Save**. Cuando estén los tres, tocá **Redeploy** y elegí `production`.

**Cuidado con el espacio:** [todas las variables juntas pueden ocupar hasta 4 KB](https://docs.aws.amazon.com/amplify/latest/userguide/environment-variables.html), unas 4.000 letras contando los nombres. Estas tres usan cerca de 1.900. Si se pasa, el despliegue falla: avisale a quien mantiene el sitio y no borres otras claves para hacer lugar.

## Paso 7. Probar

1. Entrá al panel como administración. En "Inicio" está la tarjeta "Planilla de Google".
2. Tocá "Actualizar planilla". Puede tardar unos 20 segundos. Tiene que decir "La planilla quedó al día."
3. Tocá "Abrir la planilla" y mirá la hoja "Resumen".

| Qué pasa | Qué revisar |
| --- | --- |
| Dice "Planilla sin conectar" | Falta un dato, tiene mal el nombre o no volviste a desplegar |
| Dice que quedan hojas pendientes | Probá otra vez. Si sigue igual, revisá los pasos 1 y 4, y que la clave esté completa |

## Paso 8. Borrar el archivo de la clave

Cuando funcione, borrá el archivo de **Descargas** y vaciá la papelera. No hace falta guardar una copia: si algún día la necesitás, creás otra.

## Cómo se comporta

- El sitio escribe solo en las hojas que creó. No toca "Hoja 1" ni las tuyas, y nunca lee lo que dicen las celdas.
- **Lo que escribas a mano en las hojas del sitio se pierde**, y también los filtros que pongas ahí. Para tus notas, usá otra hoja.
- Si Google falla, los datos igual quedan guardados en el sitio. La hoja queda pendiente y se completa sola al abrir el Inicio del panel, con el próximo cambio o en la limpieza diaria.
- Las edades son las del día que figura arriba de cada hoja.
- Al empezar el año, la asistencia anterior queda en una hoja con el año en el nombre. Muestra a quienes estuvieron en esa etapa.
- Al eliminar a alguien del sitio, sale de la planilla. **El historial de versiones de Google puede conservarlo.** Con una cuenta de Google personal, [el dueño de la planilla puede borrar versiones anteriores](https://support.google.com/docs/answer/190843?hl=es). También puede quedar en copias que alguien haya hecho.

## Si la clave se filtra, o querés desconectarla

1. En Google Cloud, volvé a **Cuentas de servicio > Claves** y **eliminá esa clave**. Deja de servir.
2. Para seguir usando la planilla, creá otra. En Amplify un secreto no se edita: borrá `GOOGLE_SHEETS_KEY`, cargalo de nuevo y volvé a desplegar.
3. Para desconectarla, borrá los tres datos de Amplify, volvé a desplegar y quitá a la cuenta de servicio de **Compartir**. Lo ya copiado sigue en la planilla y no se actualiza más, tampoco cuando se elimina a alguien: si ya no la usás, borrala.
