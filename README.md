<p align="center">
  <img src="client/public/LogoBatallon11.png" alt="Batallón 11 General José María Paz" width="140" />
</p>

<h1 align="center">Batallón 11 — General José María Paz</h1>

<p align="center">
  Sitio web del grupo de los <strong>Exploradores Argentinos de Don Bosco</strong> (Salesianos)
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Exploradores-Don_Bosco-1e3a8a?style=for-the-badge" alt="Exploradores Don Bosco" />
  <img src="https://img.shields.io/badge/Licencia-MIT-22c55e?style=for-the-badge" alt="MIT" />
  <img src="https://img.shields.io/badge/Web-activo-f97316?style=for-the-badge" alt="Sitio activo" />
</p>

<p align="center">
  <img src="client/public/Emblema-Mes.png" alt="Emblema del mes" width="72" />
</p>

---

## 🏕️ ¿Qué es este proyecto?

Es la **página oficial del batallón**: un lugar en internet donde la comunidad exploradoril puede **conocer la propuesta**, **ver novedades**, **enterarse de eventos** y **acercarse a cada etapa** del camino formativo.

```mermaid
flowchart TB
  subgraph publico["👀 Cualquier visitante"]
    A[Inicio y quiénes somos]
    B[Etapas del batallón]
    C[Publicaciones y eventos]
    D[Ubicación y contacto]
  end
  subgraph equipo["🔐 Equipo del batallón"]
    E[Panel de administración]
    F[Subir fotos y noticias]
  end
  E --> B
  E --> C
  F --> B
```

### 👥 ¿Para quién está pensado?

| | Quién lo usa | Para qué sirve |
| --- | --- | --- |
| 👨‍👩‍👧 | **Familias y visitantes** | Ver información del batallón, ubicación, contacto, fotos y noticias sin registrarse. |
| 🧭 | **Exploradores y jóvenes** | Entrar a la página de su etapa y ver publicaciones y galerías de su grupo. |
| 📋 | **Coordinadores y animadores** | Mantener el sitio al día desde el panel de administración. |

> 💡 **En pocas palabras:** reemplaza o complementa la cartelera física del grupo con un espacio digital ordenado, accesible desde el **celular** o la **computadora**.

---

## 🌐 ¿Qué se puede hacer en el sitio?

### 👀 Parte pública (cualquier persona)

| Sección | Qué encontrás |
| --- | --- |
| 🏠 **Inicio** | Presentación del batallón, quiénes somos y acceso a las etapas. |
| 🎖️ **Etapas** | Página propia de cada grupo con emblema, descripción, publicaciones y fotos. |
| 📰 **Publicaciones** | Novedades generales: actividades, avisos y momentos compartidos. |
| 📅 **Eventos** | Próximas actividades con fecha y lugar. |
| 📍 **Ubicación y contacto** | Cómo llegar y cómo comunicarse con el grupo. |
| 📝 **Registro** | Crear una cuenta con tus datos. Si sos menor, con los de un adulto responsable. |

### 🔐 Panel de administración (solo usuarios autorizados)

- ✏️ Publicar y editar **noticias** del sitio general o de una etapa concreta.
- 🖼️ Subir y ordenar **fotos** en las galerías.
- 📆 Gestionar **eventos** del calendario.
- 🔑 Acceso con usuario y contraseña; algunos roles solo editan su propia etapa.
- 👥 Ver, buscar y eliminar a las **personas registradas** (solo la administración).
- 🚪 Se entra desde **Iniciar sesión**, en el menú. También con **Ctrl+Shift+L** o tocando el
  emblema del pie de página en el celular. Quien se registra desde el sitio no entra al panel.

☁️ En producción las imágenes se guardan en **Amazon S3**; en desarrollo, en `server/uploads/`.

---

## 🎖️ Etapas del batallón

Cada etapa tiene su propia página. Desde el celular se ven publicaciones compactas y galería en carrusel; en computadora, el diseño es más amplio.

| | Etapa | Página |
| ---: | --- | --- |
| <img src="client/public/Logo_Honeros_Pichones.jpg" width="52" alt="Horneros y Pichones" /> | **Horneros y Pichones** | `/etapas/horneros-pichones` |
| <img src="client/public/Logo_Caminantes_y_Chispistas.png" width="52" alt="Caminantes y Chispistas" /> | **Caminantes y Chispistas** | `/etapas/caminantes-chispistas` |
| <img src="client/public/Logo_Pioneros_y_Fuegos.png" width="52" alt="Pioneros y Fuegos" /> | **Pioneros y Fuegos** | `/etapas/pioneros-fuegos` |
| <img src="client/public/Logo_Rastradores.png" width="52" alt="Rastreadores" /> | **Rastreadores** | `/etapas/rastreadores` |
| <img src="client/public/Logo_Baqueanos.png" width="52" alt="Baqueanos" /> | **Baqueanos** | `/etapas/baqueanos` |
| <img src="client/public/Logo_Soles.png" width="52" alt="Soles" /> | **Soles** | `/etapas/soles` |

📌 En cada etapa se muestran hasta **4 publicaciones** y una **galería**; si hay más contenido, aparece un botón **“Ver más”**.

---

## ⚙️ ¿Cómo está hecho por dentro?

El proyecto tiene dos partes que trabajan juntas:

| Parte | Carpeta | Rol |
| --- | --- | --- |
| 🖥️ **Sitio visible** | `client/` | Lo que ve la gente: diseño, menús y páginas. |
| ⚡ **Motor de datos** | `server/` | Guarda y entrega publicaciones, fotos, usuarios y eventos. |

Los datos viven en **PostgreSQL**. El repositorio usa **pnpm** para instalar todo de una sola vez.

---

## 🚀 Puesta en marcha

> 🛠️ Esta sección es para quien **desarrolla o mantiene** el sitio.

### ✅ Requisitos

| Herramienta | Versión |
| --- | --- |
| 🟢 **Node.js** | 22 o superior |
| 📦 **pnpm** | 9 o superior |
| 🗄️ **PostgreSQL** | 17 (la de producción) |

### 📋 Pasos básicos

```bash
# 1. Instalar dependencias
pnpm install

# 2. Configurar variables de entorno
#    Crear server/.env y client/.env
#    (base de datos, JWT, admin, mapas, etc.)

# 3. Preparar la base de datos
pnpm prisma:migrate
pnpm prisma:generate
pnpm prisma:seed

# 4. Arrancar en modo desarrollo
pnpm dev
```

| Dónde | URL |
| --- | --- |
| 🌐 Sitio web | http://localhost:5173 |
| 🔌 API | http://localhost:4000 |

📱 **Probar desde el celular (misma Wi‑Fi):** abrí `http://<IP-de-tu-PC>:5173` — la IP la muestra Vite al iniciar.

### 🔑 Variables de entorno

| Variable | Dónde | Para qué |
| --- | --- | --- |
| `DATABASE_URL`, `DIRECT_URL` | `server/.env` | PostgreSQL local. En Amplify no van. |
| `JWT_SECRET`, `COOKIE_SIGNING_SECRET`, `TOTP_ENCRYPTION_KEY` | servidor | Secretos distintos entre sí, de 32 caracteres o más. Con el último se cifran los DNI y las fichas de salud: si se pierde o cambia, los guardados no se recuperan. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | servidor | Crea o actualiza el administrador al arrancar. |
| `COORD_HORNEROS_PASSWORD`, `COORD_CAMINANTES_PASSWORD`, `COORD_PIONEROS_PASSWORD`, `COORD_RASTREADORES_PASSWORD`, `COORD_BAQUEANOS_PASSWORD`, `COORD_SOLES_PASSWORD` | servidor | Lo mismo para cada coordinador. |
| `COORD_UNIFORMES_PASSWORD` | servidor | Lo mismo para el encargado de uniformes (`uniformes@batallon11.com`), que solo entra a esa sección. |
| `VITE_MAPS_EMBED_URL`, `VITE_MAPS_OPEN_URL` | cliente | Mapa de la sede. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | servidor | Opcionales: sin las dos no aparece "Continuar con Google". Pasos en [docs/guia-google.md](docs/guia-google.md). |
| `CLIENT_URL` | servidor | Solo si hay dominio propio, junto con `VITE_SITE_URL`: Google devuelve a esa dirección. |
| `VITE_SITE_URL` | cliente | Solo si hay dominio propio. |

Las contraseñas de usuarios deben tener 12 caracteres o más; las débiles o predecibles se ignoran.

---

## 📜 Scripts útiles

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | 🚀 Frontend + backend juntos |
| `pnpm dev:client` | 🖥️ Solo el sitio web |
| `pnpm dev:server` | ⚡ Solo la API |
| `pnpm build` | 📦 Versión de producción del frontend |
| `pnpm start` | ▶️ Servidor en producción |
| `pnpm build:amplify` | ☁️ Paquete que publica Amplify |
| `pnpm prisma:studio` | 🔍 Visor visual de la base de datos |

---

## ☁️ Despliegue

El sitio corre en **AWS Amplify** (Gen3). Subir cambios a `main` publica producción; las demás ramas generan una vista previa.

| Componente | Dónde vive |
| --- | --- |
| 🖥️ Sitio y ⚡ API | Amplify, configurado en `amplify.jsonc` |
| 🗄️ Base de datos | PostgreSQL de Amplify |
| 🖼️ Imágenes | Bucket privado de Amazon S3, conectado desde **Integrations** |

- **Datos legales:** completá `shared/legal.json` y poné `registroAbierto` en `true`. Hasta entonces el registro y tres páginas legales quedan cerrados. Con el registro abierto, mientras quede un `[COMPLETAR: …]`, el build falla y el sitio publicado no cambia. Para probar en tu computadora, usá `LEGAL_DATOS_DE_PRUEBA=1 pnpm build`.
- **Cambios en la base:** agregá un archivo `migrations/<AAAAMMDDHHMMSS>_<descripcion>.sql`. Se aplica una sola vez en el siguiente despliegue; no edites uno ya aplicado.
- **Contraseñas y claves:** cargalas como *secretos* del entorno `production`. Para cambiar la clave de un usuario, cambiá el secreto y volvé a desplegar.
- **No cargues** `DATABASE_URL`, `VITE_API_URL`, `NODE_ENV` ni `PORT`, ni `CLIENT_URL` sin dominio propio: Amplify ya resuelve la conexión y el dominio. Todas las variables juntas no pueden superar 4 KB.

---

## 📄 Licencia

MIT — ver [LICENSE](./LICENSE).

<p align="center">
  <sub>⛺ Batallón 11 Gral. José María Paz · Exploradores Argentinos de Don Bosco</sub>
</p>
