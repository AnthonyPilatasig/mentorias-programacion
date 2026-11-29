#!/usr/bin/env bash
# Respaldo de la base de datos de producción (Unidad 4), sin exponer MySQL a internet.
#
#   1. Túnel SSH cifrado hacia la red privada de Railway (railway connect --tunnel-only).
#   2. mysqldump consistente (--single-transaction) sin bloquear la API.
#   3. Prueba de restauración en un MySQL temporal y conteo de tablas y filas.
#   4. Cifrado AES-256 (PBKDF2) y huella SHA-256; se borra la copia sin cifrar.
#
# Requisitos: Railway CLI con sesión iniciada (railway login) y una llave SSH registrada en
# Railway dentro de ~/.ssh, Docker y openssl. La clave de cifrado se pide por teclado
# (o se toma de la variable CLAVE_RESPALDO); no se guarda en ningún archivo.
#
# Uso:  bash scripts/respaldo.sh [carpeta-destino]      (por defecto ./respaldos)
# Restaurar: openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in <archivo>.enc | gzip -dc | mysql ...
set -euo pipefail

PROYECTO="${RAILWAY_PROJECT_ID:-72c2095c-2ffb-40be-9842-c50ef72b8da6}"
SERVICIO_BD="${SERVICIO_BD:-MySQL}"
PUERTO=13306
DESTINO="${1:-respaldos}"
TRABAJO="$(mktemp -d)"
mkdir -p "$DESTINO"

if [ -z "${CLAVE_RESPALDO:-}" ]; then
  read -rsp "Clave de cifrado del respaldo: " CLAVE_RESPALDO; echo
fi
export CLAVE_RESPALDO

limpiar() {
  [ -n "${PID_TUNEL:-}" ] && kill "$PID_TUNEL" 2>/dev/null || true
  docker rm -f restauracion-respaldo >/dev/null 2>&1 || true
  rm -rf "$TRABAJO"
}
trap limpiar EXIT

echo "1/4 Abriendo túnel privado hacia $SERVICIO_BD..."
railway connect "$SERVICIO_BD" --project "$PROYECTO" --environment production --tunnel-only --port "$PUERTO" >"$TRABAJO/tunel.log" 2>&1 &
PID_TUNEL=$!
for _ in $(seq 1 30); do (echo >"/dev/tcp/127.0.0.1/$PUERTO") 2>/dev/null && break; sleep 2; done
(echo >"/dev/tcp/127.0.0.1/$PUERTO") 2>/dev/null || { cat "$TRABAJO/tunel.log"; exit 1; }

# Credenciales leídas de Railway en el momento; viven solo dentro del contenedor.
CLAVE_ROOT="$(railway variable list --service "$SERVICIO_BD" --project "$PROYECTO" --environment production --kv | sed -n 's/^MYSQLPASSWORD=//p')"
BASE="$(railway variable list --service "$SERVICIO_BD" --project "$PROYECTO" --environment production --kv | sed -n 's/^MYSQLDATABASE=//p')"

echo "2/4 mysqldump de '$BASE'..."
docker run --rm -e MYSQL_PWD="$CLAVE_ROOT" mysql:8.4 \
  mysqldump -h host.docker.internal -P "$PUERTO" -u root --single-transaction --routines --triggers \
  --set-gtid-purged=OFF --no-tablespaces "$BASE" | gzip -9 >"$TRABAJO/respaldo.sql.gz"
kill "$PID_TUNEL" 2>/dev/null || true

echo "3/4 Prueba de restauración en un MySQL temporal..."
docker run -d --name restauracion-respaldo -e MYSQL_ROOT_PASSWORD=prueba -e MYSQL_DATABASE=restaurada mysql:8.4 >/dev/null
for _ in $(seq 1 60); do docker exec restauracion-respaldo mysqladmin ping -uroot -pprueba --silent 2>/dev/null && break; sleep 2; done
sleep 5
gzip -dc "$TRABAJO/respaldo.sql.gz" | docker exec -i restauracion-respaldo mysql -uroot -pprueba restaurada 2>/dev/null
FECHA="$(date -u +%Y%m%d-%H%M)"
docker exec restauracion-respaldo mysql -uroot -pprueba -t restaurada -e "
  SELECT (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='restaurada') AS tablas,
         (SELECT COUNT(*) FROM Mentorias) AS mentorias, (SELECT COUNT(*) FROM Mentores) AS mentores,
         (SELECT COUNT(*) FROM Reservas) AS reservas, (SELECT COUNT(*) FROM __EFMigrationsHistory) AS migraciones;" \
  2>/dev/null | tee "$DESTINO/verificacion-$FECHA.txt"

echo "4/4 Cifrando..."
ARCHIVO="$DESTINO/respaldo-produccion-$FECHA.sql.gz.enc"
openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:CLAVE_RESPALDO -in "$TRABAJO/respaldo.sql.gz" -out "$ARCHIVO"
(cd "$DESTINO" && sha256sum "$(basename "$ARCHIVO")" >"$(basename "$ARCHIVO").sha256")
echo "Listo: $ARCHIVO"
