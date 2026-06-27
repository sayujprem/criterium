import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { activarProyecto, getProyectoAdmin } from "../api.js";
import Layout from "../components/Layout.jsx";
import Spinner from "../components/Spinner.jsx";

const NIVEL_LABELS = { 1: "Nivel 1 — Inicial", 2: "Nivel 2 — En desarrollo", 3: "Nivel 3 — Competente", 4: "Nivel 4 — Experto" };

export default function ReviewInstrument() {
  const { adminToken } = useParams();
  const navigate = useNavigate();

  const [proyecto, setProyecto] = useState(null);
  const [abiertos, setAbiertos] = useState({});
  const [loading, setLoading] = useState(true);
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getProyectoAdmin(adminToken);
        if (!cancelled) {
          setProyecto(data);
          // Abre el primer criterio por defecto
          if (data.instrumento?.[0]) {
            setAbiertos({ [data.instrumento[0].criterio_id]: true });
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Error al cargar el proyecto");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [adminToken]);

  function toggleAbierto(criterio_id) {
    setAbiertos((prev) => ({ ...prev, [criterio_id]: !prev[criterio_id] }));
  }

  async function handleActivar() {
    setActivando(true);
    setError("");
    try {
      await activarProyecto(adminToken);
      navigate(`/proyecto/${adminToken}/activado`);
    } catch (err) {
      setError(err.message || "Error al activar el proyecto");
      setActivando(false);
    }
  }

  if (loading) return <Layout><Spinner label="Cargando instrumento…" /></Layout>;

  const criteriosMap = {};
  for (const c of proyecto?.criterios ?? []) {
    if (c.aprobado) criteriosMap[c.id] = c.texto;
  }

  return (
    <Layout maxWidth="max-w-3xl">
      <div className="mb-8">
        <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Paso 2 de 3</p>
        <h1 className="text-2xl font-semibold text-gray-900">Revisa el instrumento</h1>
        <p className="text-sm text-gray-500 mt-2">
          Cada criterio tiene cuatro niveles de desempeño con descriptores observables.
          Haz clic en un criterio para expandirlo.
        </p>
      </div>

      {error && (
        <div className="mb-6 px-4 py-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-2 mb-10">
        {(proyecto?.instrumento ?? []).map((item) => {
          const abierto = !!abiertos[item.criterio_id];
          return (
            <div key={item.criterio_id} className="border border-gray-200 rounded-lg overflow-hidden">
              <button
                onClick={() => toggleAbierto(item.criterio_id)}
                className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors"
              >
                <span className="text-sm font-medium text-gray-900">
                  {criteriosMap[item.criterio_id] || item.criterio_id}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-400 transition-transform ${abierto ? "rotate-180" : ""}`}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {abierto && (
                <div className="border-t border-gray-100">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="text-left px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider w-36">
                          Nivel
                        </th>
                        <th className="text-left px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                          Descriptor
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {(item.descriptores ?? []).map((d) => (
                        <tr key={d.nivel}>
                          <td className="px-5 py-3 text-xs font-medium text-gray-500 whitespace-nowrap">
                            {NIVEL_LABELS[d.nivel]}
                          </td>
                          <td className="px-5 py-3 text-sm text-gray-700 leading-relaxed">
                            {d.texto}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        onClick={handleActivar}
        disabled={activando}
        className="px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {activando ? "Activando…" : "Activar proyecto y obtener enlace"}
      </button>
    </Layout>
  );
}
