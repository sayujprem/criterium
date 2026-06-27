import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { crearRespuesta, evaluarRespuesta, getProyectoPublico } from "../api.js";
import Layout from "../components/Layout.jsx";
import Spinner from "../components/Spinner.jsx";

const NIVEL_LABELS = {
  1: "Nivel 1 — Inicial",
  2: "Nivel 2 — En desarrollo",
  3: "Nivel 3 — Competente",
  4: "Nivel 4 — Experto",
};

// Estado de la página
const ESTADO = {
  CARGANDO: "cargando",
  NO_DISPONIBLE: "no_disponible",
  NOMBRE: "nombre",
  EVALUACION: "evaluacion",
  ENVIANDO: "enviando",
  ERROR: "error",
};

export default function ParticipantEval() {
  const { codigo } = useParams();
  const navigate = useNavigate();

  const [estado, setEstado] = useState(ESTADO.CARGANDO);
  const [proyecto, setProyecto] = useState(null);
  const [nombre, setNombre] = useState("");
  const [respuestas, setRespuestas] = useState({});
  const [error, setError] = useState("");

  useEffect(() => {
    getProyectoPublico(codigo)
      .then((data) => {
        setProyecto(data);
        setEstado(ESTADO.NOMBRE);
      })
      .catch((err) => {
        if (err.status === 403 || err.status === 404) {
          setEstado(ESTADO.NO_DISPONIBLE);
        } else {
          setError(err.message || "Error al cargar el proyecto");
          setEstado(ESTADO.ERROR);
        }
      });
  }, [codigo]);

  function handleNombreSubmit(e) {
    e.preventDefault();
    if (!nombre.trim()) return;
    setEstado(ESTADO.EVALUACION);
  }

  function elegirNivel(criterioId, nivel) {
    setRespuestas((prev) => ({ ...prev, [criterioId]: nivel }));
  }

  // Obtiene los criterios aprobados del proyecto
  const criteriosAprobados = (proyecto?.criterios ?? []).filter((c) => c.aprobado);

  const todoRespondido =
    criteriosAprobados.length > 0 &&
    criteriosAprobados.every((c) => respuestas[c.id] !== undefined);

  // Obtiene descriptores de un criterio desde el instrumento
  function getDescriptores(criterioId) {
    const entrada = (proyecto?.instrumento ?? []).find(
      (i) => i.criterio_id === criterioId
    );
    return entrada?.descriptores ?? [];
  }

  async function handleEnviar() {
    setEstado(ESTADO.ENVIANDO);
    setError("");
    try {
      const { id } = await crearRespuesta(codigo, nombre.trim(), respuestas);
      await evaluarRespuesta(codigo, id);
      navigate(`/p/${codigo}/resultado/${id}`);
    } catch (err) {
      setError(err.message || "Error al enviar la evaluación");
      setEstado(ESTADO.EVALUACION);
    }
  }

  if (estado === ESTADO.CARGANDO) {
    return (
      <Layout>
        <Spinner label="Iniciando… (puede tardar unos segundos la primera vez)" />
      </Layout>
    );
  }

  if (estado === ESTADO.NO_DISPONIBLE) {
    return (
      <Layout>
        <div className="max-w-md">
          <h1 className="text-xl font-semibold text-gray-900 mb-3">Proyecto no disponible</h1>
          <p className="text-sm text-gray-500">
            Este proyecto aún no está activo o el enlace no es correcto.
            Verifica con quien te lo compartió.
          </p>
        </div>
      </Layout>
    );
  }

  if (estado === ESTADO.ERROR) {
    return (
      <Layout>
        <div className="max-w-md">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      </Layout>
    );
  }

  if (estado === ESTADO.NOMBRE) {
    return (
      <Layout>
        <div className="max-w-md">
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">{proyecto?.nombre}</h1>
          <p className="text-sm text-gray-500 mb-10 leading-relaxed">
            A continuación realizarás una autoevaluación criterial. Para cada criterio,
            leerás cuatro descriptores de desempeño y elegirás el que mejor te representa.
          </p>
          <form onSubmit={handleNombreSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Tu nombre completo
              </label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                maxLength={100}
                required
                autoFocus
                placeholder="Ej: Ana García"
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-gray-500 placeholder-gray-400"
              />
            </div>
            <button
              type="submit"
              disabled={!nombre.trim()}
              className="px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Comenzar evaluación
            </button>
          </form>
        </div>
      </Layout>
    );
  }

  if (estado === ESTADO.ENVIANDO) {
    return (
      <Layout>
        <Spinner label="Generando tu diagnóstico y plan de mejora… Esto puede tardar unos segundos." />
      </Layout>
    );
  }

  // Estado EVALUACION
  const respondidos = Object.keys(respuestas).length;
  return (
    <Layout maxWidth="max-w-2xl">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-gray-900 mb-1">{proyecto?.nombre}</h1>
        <p className="text-sm text-gray-500">
          Hola, {nombre}. Selecciona el nivel que mejor describe tu desempeño en cada criterio.
        </p>
        <div className="mt-3 h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gray-900 rounded-full transition-all"
            style={{ width: `${(respondidos / criteriosAprobados.length) * 100}%` }}
          />
        </div>
        <p className="text-xs text-gray-400 mt-1">
          {respondidos} de {criteriosAprobados.length} criterios respondidos
        </p>
      </div>

      {error && (
        <div className="mb-6 px-4 py-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-10 mb-12">
        {criteriosAprobados.map((c, idx) => {
          const descriptores = getDescriptores(c.id);
          const nivelElegido = respuestas[c.id];
          return (
            <div key={c.id}>
              <div className="mb-4">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">
                  Criterio {idx + 1} de {criteriosAprobados.length}
                </p>
                <h2 className="text-base font-semibold text-gray-900">{c.texto}</h2>
                <p className="text-sm text-gray-500 mt-1 leading-relaxed">{c.definicion}</p>
              </div>

              <div className="space-y-2.5">
                {descriptores.map((d) => {
                  const seleccionado = nivelElegido === d.nivel;
                  return (
                    <label
                      key={d.nivel}
                      className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                        seleccionado
                          ? "border-gray-900 bg-gray-50"
                          : "border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`criterio-${c.id}`}
                        value={d.nivel}
                        checked={seleccionado}
                        onChange={() => elegirNivel(c.id, d.nivel)}
                        className="mt-0.5 shrink-0 accent-gray-900"
                      />
                      <div>
                        <p className="text-xs font-semibold text-gray-500 mb-0.5">
                          {NIVEL_LABELS[d.nivel]}
                        </p>
                        <p className="text-sm text-gray-700 leading-relaxed">{d.texto}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={handleEnviar}
        disabled={!todoRespondido}
        className="px-6 py-3 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {todoRespondido
          ? "Enviar evaluación y ver diagnóstico"
          : `Responde todos los criterios (faltan ${criteriosAprobados.length - respondidos})`}
      </button>
    </Layout>
  );
}
