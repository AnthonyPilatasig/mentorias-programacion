# Despliegue en producción (Unidad 4)

| Componente | Plataforma | URL |
|---|---|---|
| Front-end (Vue 3 SPA/PWA) | Netlify | `FRONT_URL` (variable de GitHub) |
| API (ASP.NET Core 10, Docker) | Railway | `API_URL` (variable de GitHub) · documentación en `/docs` |
| Base de datos (MySQL 8) | Railway, solo red privada | `mysql.railway.internal:3306` |

```
Navegador ──HTTPS──> Netlify (CDN: HTML/JS/CSS, CSP, HSTS)
    │
    └──HTTPS + CORS + cookie de sesión (SameSite=None; Secure; Partitioned)──> Railway: API
                                                                                     │ red privada
                                                                                     └──> MySQL (usuario mentorias_app: solo SELECT/INSERT/UPDATE/DELETE)
```

## 1. Configuración por entorno (sin secretos en el repositorio)

**Railway → servicio `api` → Variables** (los valores entre `${{ }}` son referencias de Railway, no texto copiado):

| Variable | Valor |
|---|---|
| `RAILWAY_DOCKERFILE_PATH` | `backend/Dockerfile` (Railway construye la imagen con este Dockerfile) |
| `ASPNETCORE_ENVIRONMENT` | `Production` (logs JSON, sin migrar al iniciar) |
| `ASPNETCORE_FORWARDEDHEADERS_ENABLED` | `true` (HTTPS e IP real detrás del proxy) |
| `ConnectionStrings__Mentorias` | `server=${{MySQL.MYSQLHOST}};port=${{MySQL.MYSQLPORT}};database=${{MySQL.MYSQLDATABASE}};user=mentorias_app;password=${{shared.DB_APP_PASSWORD}}` |
| `ConnectionStrings__Migraciones` | `server=${{MySQL.MYSQLHOST}};port=${{MySQL.MYSQLPORT}};database=${{MySQL.MYSQLDATABASE}};user=root;password=${{MySQL.MYSQLPASSWORD}}` (solo la usa el pre-deploy) |
| `Cors__Origenes__0` | `https://anthonypilatasig.github.io` |
| `Cors__Origenes__1` | URL de Netlify, sin `/` final |
| `Sesion__EntreSitios` | `true` |
| `Mentor__Correo` / `Mentor__Password` | cuenta del mentor (contraseña fuerte) |

**Railway → `api` → Settings → Deploy** (se configura una vez en el panel; el formato `railway.json` quedó obsoleto en Railway):

| Ajuste | Valor |
|---|---|
| Pre-deploy command | `dotnet Mentorias.Api.dll --migrar` |
| Healthcheck Path | `/health` (timeout 180 s) |
| Restart Policy | On Failure, 5 reintentos |

`DB_APP_PASSWORD` es una *shared variable* del proyecto generada al azar (≥ 16 caracteres). `PORT` la inyecta Railway y la API la lee al arrancar.

**GitHub → Settings → Secrets and variables → Actions**

| Tipo | Nombre | Para qué |
|---|---|---|
| Secret | `RAILWAY_TOKEN` | token de **proyecto** (solo puede desplegar este proyecto) |
| Secret | `RAILWAY_API_TOKEN`, `RAILWAY_SSH_KEY` | túnel SSH del workflow de respaldo (programación desactivada; ver sección 4) |
| Secret | `BACKUP_PASSPHRASE` | cifrado AES-256 de los respaldos |
| Secret | `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` | publicar el front-end |
| Secret | `MENTOR_CORREO`, `MENTOR_PASSWORD` | prueba de humo del inicio de sesión |
| Variable | `API_URL`, `FRONT_URL`, `RAILWAY_SERVICE`, `RAILWAY_PROJECT_ID` | URLs públicas y nombre del servicio (no son secretos) |

## 2. Flujo reproducible (`.github/workflows/despliegue.yml`)

Cada push a `main` ejecuta:

1. **gitleaks**: revisa todo el historial en busca de credenciales.
2. **Pruebas**: xUnit + Testcontainers (API y MySQL reales), ESLint, Vitest, build y Playwright E2E con `docker compose`.
3. **API → Railway**: `railway up` construye `backend/Dockerfile`. El *pre-deploy* `dotnet Mentorias.Api.dll --migrar` aplica las migraciones con la cuenta administradora y asegura `mentorias_app` con privilegios mínimos. Después, Railway solo activa la versión nueva si `/health` responde; mientras tanto la anterior sigue atendiendo.
4. El pipeline espera a que `/health` devuelva `"version":"<commit>"`.
5. **Front → Netlify**: build con `VITE_API_URL` del entorno y verificación del build (CSP con la URL de la API); se recuerda el despliegue publicado, se publica con `--prod` y se hace la prueba de humo (HTML, CSP y HSTS). **Si falla, se restaura automáticamente el despliegue anterior** (`restoreSiteDeploy`).
6. **Verificación en producción**: HSTS, CORS permitido y CORS rechazado, Playwright contra Netlify (catálogo, horarios e inicio de sesión entre sitios), **k6** (latencia p95 y tasa de errores) y **Lighthouse** (rendimiento, accesibilidad y LCP). Los resultados quedan como artefacto `evidencias-produccion`.

Local, con la misma forma que producción: `docker compose up --build` (servicios `db` → `migrar` → `api`).

## 3. Estrategia de reversión

Las migraciones son **aditivas** (solo agregan tablas o columnas), así que el código anterior sigue funcionando con el esquema nuevo.

| Situación | Acción |
|---|---|
| El health check de la versión nueva falla | Automático: Railway no la activa y la anterior sigue en servicio. |
| La prueba de humo del front-end falla | Automático: el pipeline restaura en Netlify el despliegue publicado anterior. |
| Error detectado después de publicar | GitHub → Actions → *Despliegue a producción* → **Run workflow** con `ref` = commit estable anterior (`git log --oneline`). Vuelve a pasar pruebas y verificación. |
| Revertir de inmediato sin esperar al pipeline | Railway → Deployments → despliegue anterior → **Redeploy**. Netlify → Deploys → despliegue anterior → **Publish deploy**. |
| Dejar el historial coherente | `git revert <commit>` + push (dispara el pipeline normal). |

## 4. Base de datos: acceso y respaldo

* MySQL **sin TCP proxy público**: solo es accesible por la red privada de Railway.
* La API usa `mentorias_app` (SELECT, INSERT, UPDATE, DELETE). No puede crear, alterar ni borrar tablas, y la prueba `MinimoPrivilegioTests` lo comprueba.
* El contenedor de la API no guarda estado: los adjuntos, las sesiones y las claves de cifrado están en MySQL, así que **el respaldo de la base de datos cubre todo**.
* **Respaldo** (`scripts/respaldo.sh`): el plan de prueba de Railway no incluye respaldos nativos (crear respaldos y programarlos requiere el plan Pro). Por eso se usa un respaldo lógico propio que **no expone la base a internet**:
  1. `railway connect MySQL --tunnel-only` abre un túnel SSH cifrado hacia la red privada, con una llave SSH dedicada registrada en Railway.
  2. `mysqldump --single-transaction` saca una copia consistente sin bloquear la API.
  3. **Prueba de restauración**: se carga en un MySQL temporal y se cuentan tablas y filas (última: 9 tablas, 6 mentorías, 1 mentor, 2 migraciones).
  4. Se cifra con AES-256 (PBKDF2, 200 000 iteraciones), se guarda su huella SHA-256 y se borra la copia sin cifrar. Los respaldos nunca entran al repositorio (`.gitignore`).
  * El workflow `respaldo.yml` hace lo mismo en GitHub Actions, pero su programación diaria está **desactivada**: el CLI de Railway no detecta la llave SSH en el runner con un token de workspace. Automatizarlo está en el plan de mejora (Railway Pro con respaldos nativos, o resolver la llave en CI).
* **Restaurar en producción**:
  1. Descifrar: `openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in respaldo-produccion-AAAAMMDD-HHMM.sql.gz.enc -out respaldo.sql.gz` (pide la clave).
  2. Abrir el túnel: `railway connect MySQL --tunnel-only --port 13306`.
  3. Cargar: `gzip -dc respaldo.sql.gz | docker run -i --rm mysql:8.4 mysql -h host.docker.internal -P13306 -uroot -p railway`.
  4. Comprobar `/health` y el catálogo.

## 5. Observabilidad

* `GET /health/live`: el proceso responde. `GET /health`: además MySQL responde e informa la versión desplegada.
* Logs JSON en Railway → servicio → *Logs*: una línea por petición (método, ruta, estado y duración, sin cookies ni cuerpos), además de errores con `traceId`, que también recibe el cliente en cada ProblemDetails.
* Métricas de CPU y memoria: Railway → servicio → *Metrics*.
