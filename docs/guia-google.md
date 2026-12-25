# Guía: activar "Continuar con Google"

Es para el dueño del sitio. No sirve para la planilla: esa tiene [su propia guía](guia-planilla.md) y otras claves.

Es opcional: sin las dos claves el botón no aparece y todo lo demás funciona igual.

## Antes de empezar: el dominio

**Recomendación: conseguí un dominio propio** (por ejemplo, uno `.com.ar`) antes de activarlo para las familias.

- Google pide [usar solo dominios propios](https://developers.google.com/identity/verification/authentication-policy-compliance) y registrar el dominio principal de la dirección como ["dominio autorizado"](https://support.google.com/cloud/answer/15549049?hl=es).
- En `batallon11.amplify.app`, el dominio principal es `amplify.app`, que es de Amazon. Google toma los dominios de una [lista pública](https://publicsuffix.org/list/public_suffix_list.dat): ahí está `amplifyapp.com`, pero no `amplify.app` (comprobado el 24/12/2026).
- Para demostrar que un dominio es tuyo hay que [cambiar su DNS](https://support.google.com/cloud/answer/13804266?hl=es). Con `amplify.app` no podés.

¿Funciona igual con `batallon11.amplify.app`? No lo pudimos comprobar: la documentación de Google no lo prohíbe por su nombre, pero no cumple la regla de usar dominios propios. Puede que la consola no lo acepte o que Google lo corte más adelante. Si funciona, la pantalla de Google va a mostrar el dominio y no el nombre ni el logo del batallón, porque [para eso hay que verificar la marca](https://support.google.com/cloud/answer/13463073?hl=es).

**Si usás un dominio propio**, avisale a quien mantiene el sitio antes de seguir: tiene que conectarlo en Amplify y cargar `CLIENT_URL` y `VITE_SITE_URL` con esa dirección. Si no, Google devuelve a la gente a la dirección vieja y el ingreso falla.

En los pasos que siguen, donde dice `batallon11.amplify.app` poné tu dominio si tenés uno.

## Paso 1. Crear el proyecto

1. Entrá a [console.cloud.google.com](https://console.cloud.google.com/) con una cuenta de Google del batallón, no la personal de alguien que después se puede ir.
2. Arriba, tocá el selector de proyectos y después **Proyecto nuevo**. Ponele "Batallón 11".
3. Con ese proyecto elegido, buscá **Google Auth Platform** y tocá **Comenzar**.

## Paso 2. La pantalla que ven las familias

1. Nombre de la aplicación: **Batallón 11**. Email de asistencia: uno que alguien lea.
2. Público: **Externo**.
3. Email de contacto: el mismo. Aceptá la política y tocá **Crear**.
4. En **Desarrollo de la marca** completá:
   - Página principal: `https://batallon11.amplify.app`
   - Política de privacidad: `https://batallon11.amplify.app/privacidad`
   - Dominio autorizado: `amplify.app` (o tu dominio)

   La página de privacidad tiene que abrir. Mientras el registro esté cerrado, todavía no existe.
5. No subas un logo por ahora: obliga a verificar la marca.
6. En **Acceso a los datos** no agregues nada. El sitio pide solo nombre, email y perfil.

## Paso 3. Publicarla

En **Público**, tocá **Publicar app**. Tiene que decir **En producción**, no "Prueba": [las aplicaciones en prueba tienen límites](https://support.google.com/cloud/answer/15549945?hl=es).

## Paso 4. Crear las dos claves

1. En **Clientes**, tocá **Crear cliente** y elegí **Aplicación web**.
2. En **URIs de redireccionamiento autorizados** agregá exactamente esto, sin barra al final:

   ```
   https://batallon11.amplify.app/api/auth/google/callback
   ```

3. Dejá vacío **Orígenes autorizados de JavaScript**.
4. Tocá **Crear**. Aparecen el **ID de cliente** y el **secreto del cliente**.

[El secreto se ve una sola vez](https://support.google.com/cloud/answer/15549257?hl=es): dejá esa ventana abierta hasta terminar el paso 5. No lo mandes por chat ni por email, y no lo guardes en el código.

## Paso 5. Cargarlas en Amplify

1. Entrá a Amplify, abrí el sitio y buscá los secretos del entorno **production**, donde ya están las demás claves.
2. Creá estos dos, con esos nombres exactos:

   | Nombre | Valor |
   | --- | --- |
   | `GOOGLE_CLIENT_ID` | El ID de cliente |
   | `GOOGLE_CLIENT_SECRET` | El secreto del cliente |

3. Volvé a desplegar `main`.

Cargalos solo en `production`: la vista previa tiene otra dirección y Google la rechazaría.

## Paso 6. Probar

1. Abrí `/iniciar-sesion`. Tiene que aparecer **Continuar con Google**.
2. Entrá con una cuenta de Google que no sea del equipo. Si no tiene cuenta en el sitio, se crea sola y entra a "Mi familia".

| Qué pasa | Qué hacer |
| --- | --- |
| No aparece el botón | Falta una clave, tiene mal el nombre o no volviste a desplegar. |
| Google dice `redirect_uri_mismatch` | La dirección del paso 4 no es idéntica. Los cambios pueden tardar de 5 minutos a unas horas. |
| Al volver, el sitio dice que no se pudo ingresar | Puede ser un secreto mal copiado. En los registros del servidor aparece `http_401` o `http_400`. |

Para apagarlo, borrá los dos secretos y volvé a desplegar. Quien se registró solo con Google no tiene contraseña y no va a poder entrar hasta que lo actives de nuevo.

Los administradores, editores y coordinadores siguen entrando con su email y contraseña: con Google no pueden.

Los nombres de los menús pueden cambiar un poco: Google actualiza su consola seguido.
