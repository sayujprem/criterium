import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getRespuestaAdmin, listarRespuestas } from "../api.js";
import Layout from "../components/Layout.jsx";
import Spinner from "../components/Spinner.jsx";

function formatFecha(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminPanel() {
  const { adminToken } = useParams();

  const [respuestas, setRespuestas] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detalle, setDetalle] = useState(null);
  const [loadingDetalle, setLoadingDetalle] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await listarRespuestas(adminToken);
        if (!cancelled) setRespuestas(data);
      } catch (err) {
        if (!cancelled) setError(err.message || "Error al cargar respuestas");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [adminToken]);

  async function verDetalle(id) {
    setLoadingDetalle(true);
    setDetalle(null);
    try {
      const data = await getRespuestaAdmin(adminToken, id);
      setDetalle(data);
    } catch (err) {
      setError(err.message || "Error al cargar diagnóstico");
    } finally {
      setLoadingDetalle(false);
    }
  }

  if (loading) return <Layout><Spinner label="Cargando participantes…" /></Layout>;

  return (
    <Layout maxWidth="max-w-4xl">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">Panel de administración</h1>
        <p className="text-sm text-gray-500 mt-1">
          {respuestas?.length ?? 0} participante{respuestas?.length !== 1 ? "s" : ""}
        </p>
      </div>

      {error && (
        <div className="mb-6 px-4 py-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}

      {respuestas?.length === 0 ? (
        <p className="text-sm text-gray-400">Todavía no hay participantes.</p>
      ) : (
        <div className="border border-gray-200 rounded-lg overflow-hidden mb-8">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Participante
                </th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Enviado
                </th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {respuestas.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3.5 font-medium text-gray-900">{r.nombre}</td>
                  <td className="px-5 py-3.5 text-gray-500 text-xs">{formatFecha(r.enviado_en)}</td>
                  <td className="px-5 py-3.5">
                    {r.tiene_diagnostico ? (
                      <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                        Completado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 bg-gray-400 rounded-full" />
                        Sin diagnóstico
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => verDetalle(r.id)}
                      className="text-xs font-medium text-gray-700 hover:text-gray-900 underline underline-offset-2"
                    >
                      Ver diagnóstico
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detalle del diagnóstico seleccionado */}
      {loadingDetalle && <Spinner label="Cargando diagnóstico…" />}
      {detalle && !loadingDetalle && (
        <div className="border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Diagnóstico — {detalle.nombre}
            </h2>
            <button
              onClick={() => setDetalle(null)}
              className="text-xs text-gray-400 hover:text-gray-700"
            >
              Cerrar
            </button>
          </div>

          {detalle.diagnostico ? (
            <>
              <div className="prose-criterium text-sm text-gray-700 mb-6 leading-relaxed whitespace-pre-line">
                {detalle.diagnostico}
              </div>

              {detalle.plan?.length > 0 && (
                <>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Plan de mejora</h3>
                  <div className="space-y-4">
                    {detalle.plan.map((item) => (
                      <div key={item.criterio_id}>
                        <p className="text-sm font-medium text-gray-800 mb-1">
                          {item.criterio_nombre}{" "}
                          <span className="text-xs text-gray-400 font-normal">(Nivel {item.nivel_actual})</span>
                        </p>
                        <ul className="space-y-1">
                          {item.acciones.map((a, i) => (
                            <li key={i} className="text-sm text-gray-600 flex gap-2">
                              <span className="text-gray-300 shrink-0">•</span>
                              {a}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <p className="text-sm text-gray-400">
              Este participante aún no tiene diagnóstico generado.
            </p>
          )}
        </div>
      )}
    </Layout>
  );
}
