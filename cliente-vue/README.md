# Cliente Vue 3: SPA/PWA (Unidad 3)

Aplicación de una sola página en **Vue 3 + Vue Router** que consume la API de la Unidad 2. Es instalable como PWA y
ofrece una experiencia sin conexión limitada y segura.

| | |
|---|---|
| Demostración (recomendada) | `docker compose up --build` en la raíz y abrir **http://localhost:8080/app/** |
| GitHub Pages | https://anthonypilatasig.github.io/mentorias-programacion/app/ (usa la API local en `http://localhost:8080`; el panel del mentor requiere la versión de Docker por la cookie `SameSite=Strict`) |
| Mentor de prueba | `mentor@mentorias.dev` / `Mentor#2026` |

## Ejecutar

```bash
# Opción 1: todo con Docker (MySQL + API + este cliente compilado en /app/)
docker compose up --build             # desde la raíz del repositorio

# Opción 2: desarrollo con recarga en caliente (la API debe estar en :8080)
cd cliente-vue
npm ci
npm run dev                           # http://localhost:5173, /api se reenvía a :8080
```

| Script | Qué hace |
|---|---|
| `npm run lint` | ESLint con `eslint-plugin-vue` (prohíbe mutar props y exige `emits` y tipos de props) |
| `npm test` | 58 pruebas unitarias y de componentes con Vitest + Vue Test Utils |
| `npm run build` | Build de producción con manifest y service worker |
| `npm run test:e2e` | 33 pruebas Playwright contra la API real (incluye axe-core a 360, 768 y 1280 px) |
| `npm run capturas` | Regenera las capturas de `evidencias/` |

## Arquitectura de componentes

```mermaid
flowchart TD
  App[App.vue<br/>foco y anuncio al navegar] --> AppHeader
  App --> AvisoConexion
  App --> ActualizacionPwa
  App --> RV{{RouterView}}
  RV --> CatalogoView --> FiltroCategorias & TarjetaMentoria & EstadoPeticion
  RV --> MentoriaView --> EstadoPeticion
  RV --> ReservarView --> FormularioReserva & ConfirmacionReserva
  FormularioReserva --> SelectorHorario & CampoTexto & ResumenErrores
  RV --> LoginView --> CampoTexto
  RV --> PanelView --> TarjetaReserva & Paginacion

  subgraph Lógica sin interfaz
    usePeticion[[usePeticion<br/>estados + AbortController + turnos]]
    sesion[(stores/sesion<br/>único estado compartido)]
    http[[services/http.js<br/>único fetch]]
    api[[services/api.js<br/>contratos]]
  end
  CatalogoView & MentoriaView & ReservarView & PanelView & FormularioReserva -.-> usePeticion -.-> api --> http
  AppHeader & LoginView & PanelView & router["router (guarda)"] -.-> sesion -.-> api
```

| Capa | Responsabilidad | Regla |
|---|---|---|
| `views/` | Una por ruta: obtienen datos y coordinan componentes | Leen filtros de la URL; no usan `fetch` |
| `components/` | Presentación con **props** de entrada y **eventos** de salida | No llaman a la API (salvo `FormularioReserva`, que consulta sus propios horarios); nunca mutan props |
| `composables/` | `usePeticion` (estados y concurrencia), `useEnLinea` | Sin interfaz |
| `stores/sesion.js` | La sesión del mentor, que necesitan cabecera, router y panel | Expuesta con `readonly`; solo sus funciones la modifican |
| `services/` | `http.js` (único `fetch`) y `api.js` (contratos de la API) | Toda la red pasa por aquí |

**Estado compartido solo donde hace falta:** la sesión es el único estado global. El filtro del catálogo y la página
o el estado del panel viven en la **URL** (`?categoria=web`, `?estado=pendiente&pagina=2`), así se pueden compartir y
recargar. Los datos del formulario son locales a `FormularioReserva`.

## Estrategia de API

- **Servicio único** (`services/http.js`): URL base, `Accept`, `Content-Type`, `If-Match`, tiempo máximo de 10 s
  (`AbortSignal.timeout`) y credenciales solo en el mismo origen.
- **Se valida `response.ok`** y además que el cuerpo sea JSON. Todo error se convierte en `ErrorApi` con `status`,
  `codigo`, `campos` (errores por campo de RFC 9457) y `traceId`. Sin red: `status 0` con mensaje según
  `navigator.onLine`.
- **Condiciones de carrera** (`usePeticion`): cada consulta nueva **aborta la anterior** (`AbortController`) y lleva
  un **número de turno**: si una respuesta vieja llega tarde, se descarta. Al desmontar el componente se aborta lo
  pendiente. Aplica al filtro del catálogo, a los horarios al cambiar de día o de mentoría y a la paginación del panel.
- **Envíos:** botón deshabilitado durante el `POST` (sin dobles reservas desde la UI); `PATCH` con `If-Match` de la
  versión mostrada.
- **Retroalimentación por código:** 400 → error junto a cada campo y resumen enfocado · 401 → vuelve al ingreso
  conservando la ruta · 409 → aviso y recarga de horarios o de la lista · 412 → "cambió en otra pestaña", recarga ·
  429 → mensaje de la API · red caída o tiempo agotado → mensaje y botón **Reintentar**.
- **Estados en todas las vistas:** cargando (`role="status"`, `aria-busy`), éxito, vacío y error (`role="alert"`).

## PWA y caché

| Recurso | Estrategia | Por qué |
|---|---|---|
| App shell (HTML, JS, CSS, íconos) | **Precache** (Workbox), versionado por hash | La app abre sin conexión; `cleanupOutdatedCaches` borra versiones viejas |
| `GET /api/mentorias` y `/api/mentorias/{id}` | **Network first**, timeout 4 s, máx. 20 entradas, 24 h, solo 200 | Catálogo público y poco cambiante: datos frescos si hay red, guardados si no |
| `/api/horarios` | **Solo red** | Mostrar horarios viejos invitaría a reservar uno ocupado |
| `/api/reservas`, `/api/auth/*` | **Solo red** | Datos personales y sesión: nunca se guardan en el dispositivo |

- `registerType: 'prompt'`: una versión nueva **no** se activa sola a mitad de una reserva; se muestra
  "Hay una versión nueva" con **Actualizar** / **Más tarde**.
- Historial con hash (`#/ruta`): funciona igual en `/app/` y en GitHub Pages sin reglas de reescritura.
- Manifest: `standalone`, `lang: es-EC`, íconos de 192 y 512 px y uno *maskable*, `theme_color` del sitio.

## Accesibilidad y diseño adaptable

- Mobile first con los tokens de color de la Unidad 1; quiebres en **48 em** (menú en barra, dos columnas, campos
  lado a lado) y **64 em** (portada en dos columnas, tres tarjetas por fila). `prefers-reduced-motion` y
  `forced-colors`.
- Al navegar se mueve el foco al `h1` de la vista y se anuncia el título; enlace "Saltar al contenido".
- Formularios con `label`, `fieldset/legend`, `aria-invalid`, `aria-describedby` y resumen de errores enfocable cuyos
  enlaces mueven el foco (no cambian la ruta del hash). Horarios como radios nativos: los ocupados están
  deshabilitados y se anuncian "(no disponible)".
- Filtros con `aria-pressed`, menú con `aria-expanded` y cierre con Esc, objetivos táctiles de 44 px.
- Verificado con axe-core (WCAG 2.2 AA) a 360, 768 y 1280 px y sin desbordamiento horizontal.
