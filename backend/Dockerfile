# Se construye desde la raíz del repositorio: docker compose up --build
# Cliente Vue (Unidad 3): SPA/PWA compilada con Vite; se sirve en /app/ desde el mismo origen que la API
FROM node:22-alpine AS cliente
WORKDIR /cliente
COPY cliente-vue/package.json cliente-vue/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY cliente-vue/ ./
RUN npm run build

# Compilación de la API
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend/src/Mentorias.Api/Mentorias.Api.csproj backend/src/Mentorias.Api/
RUN dotnet restore backend/src/Mentorias.Api/Mentorias.Api.csproj
COPY backend/src/Mentorias.Api/ backend/src/Mentorias.Api/
RUN dotnet publish backend/src/Mentorias.Api/Mentorias.Api.csproj -c Release -o /app --no-restore

# Ejecución: imagen ligera, usuario sin privilegios y el sitio de frontend/ como archivos estáticos
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
COPY frontend/index.html frontend/panel.html /app/wwwroot/
COPY frontend/css /app/wwwroot/css
COPY frontend/js /app/wwwroot/js
COPY frontend/img /app/wwwroot/img
COPY --from=cliente /cliente/dist /app/wwwroot/app
# Sin estado local: adjuntos y claves de cifrado viven en MySQL (Unidad 4).
# Usuario sin privilegios; el puerto se toma de PORT si la plataforma lo define (Railway), si no 8080.
USER $APP_UID
# GC de estación de trabajo: menos memoria en un contenedor pequeño (Railway cobra por memoria usada).
ENV ASPNETCORE_HTTP_PORTS=8080 DOTNET_gcServer=0
EXPOSE 8080
ENTRYPOINT ["dotnet", "Mentorias.Api.dll"]
