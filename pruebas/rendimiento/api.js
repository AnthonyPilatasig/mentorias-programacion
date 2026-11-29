// Prueba de carga de la API con k6: catálogo, detalle, horarios y health check.
// Uso:  k6 run -e API_URL=https://<api>.up.railway.app pruebas/rendimiento/api.js
// Métricas: latencia p95 (http_req_duration), tasa de errores y peticiones por segundo.
import http from 'k6/http';
import { check, sleep } from 'k6';

const API = (__ENV.API_URL || 'http://localhost:8080').replace(/\/$/, '');

export const options = {
  scenarios: {
    navegacion: {
      executor: 'ramping-vus',
      stages: [
        { duration: '10s', target: 20 },
        { duration: '30s', target: 20 },
        { duration: '5s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
    'http_req_duration{endpoint:catalogo}': ['p(95)<500'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'max'],
};

// Próximo día hábil (lun-sáb) en formato AAAA-MM-DD para consultar horarios.
function proximoDiaHabil() {
  const d = new Date(Date.now() + 24 * 3600 * 1000);
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const FECHA = proximoDiaHabil();

const ENCABEZADOS ={ headers: { 'Accept-Encoding': 'gzip, br', Accept: 'application/json' } };

export default function () {
  const catalogo = http.get(`${API}/api/mentorias`, { ...ENCABEZADOS, tags: { endpoint: 'catalogo' } });
  check(catalogo, { 'catálogo 200': (r) => r.status === 200 });

  const id = 1 + Math.floor(Math.random() * 6);
  const detalle = http.get(`${API}/api/mentorias/${id}`, { ...ENCABEZADOS, tags: { endpoint: 'detalle' } });
  check(detalle, { 'detalle 200': (r) => r.status === 200 });

  const horarios = http.get(`${API}/api/horarios?fecha=${FECHA}&mentoriaId=${id}`, { ...ENCABEZADOS, tags: { endpoint: 'horarios' } });
  check(horarios, { 'horarios 200': (r) => r.status === 200 });

  const salud = http.get(`${API}/health`, { tags: { endpoint: 'health' } });
  check(salud, { 'health 200': (r) => r.status === 200 });

  sleep(1);
}
