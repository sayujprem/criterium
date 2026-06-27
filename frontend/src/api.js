/**
 * Capa de acceso a la API.
 * adminToken viaja en header X-Admin-Token, nunca en la URL del backend.
 */

const BASE = "/api";

async function request(method, path, { body, adminToken } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (adminToken) {
    headers["X-Admin-Token"] = adminToken;
  }

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    let detail = `Error ${res.status}`;
    try {
      const json = await res.json();
      detail = json.detail || detail;
    } catch {
      // mantiene el detail por defecto
    }
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

// ── Endpoints públicos ───────────────────────────────────────────────────────

export const crearProyecto = (nombre, marco) =>
  request("POST", "/proyectos", { body: { nombre, marco } });

export const getProyectoPublico = (codigo) =>
  request("GET", `/p/${codigo}`);

export const crearRespuesta = (codigo, nombre, respuestas) =>
  request("POST", `/p/${codigo}/respuestas`, { body: { nombre, respuestas } });

export const evaluarRespuesta = (codigo, respuestaId) =>
  request("POST", `/p/${codigo}/respuestas/${respuestaId}/evaluar`);

export const getRespuestaParticipante = (codigo, respuestaId) =>
  request("GET", `/p/${codigo}/respuestas/${respuestaId}`);

// ── Endpoints de administración ──────────────────────────────────────────────

export const getProyectoAdmin = (adminToken) =>
  request("GET", "/admin/proyecto", { adminToken });

export const generarCriterios = (adminToken) =>
  request("POST", "/admin/criterios", { adminToken });

export const guardarAprobaciones = (adminToken, aprobaciones) =>
  request("PATCH", "/admin/criterios", { adminToken, body: { aprobaciones } });

export const generarInstrumento = (adminToken) =>
  request("POST", "/admin/instrumento", { adminToken });

export const activarProyecto = (adminToken) =>
  request("POST", "/admin/activar", { adminToken });

export const listarRespuestas = (adminToken) =>
  request("GET", "/admin/respuestas", { adminToken });

export const getRespuestaAdmin = (adminToken, respuestaId) =>
  request("GET", `/admin/respuestas/${respuestaId}`, { adminToken });
