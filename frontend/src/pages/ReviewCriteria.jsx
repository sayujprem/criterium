import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { generarCriterios, generarInstrumento, guardarAprobaciones } from "../api.js";
import Layout from "../components/Layout.jsx";
import Spinner from "../components/Spinner.jsx";

export default function ReviewCriteria() {
  const { adminToken } = useParams();
  const navigate = useNavigate();

  const [criterios, setCriterios] = useState(null);
  const [advertencia, setAdvertencia] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await generarCriterios(adminToken);
        if (!cancelled) {
          setCriterios(data.criterios.map((c) => ({ ...c, aprobado: true })));
          setAdvertencia(data.advertencia || null);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Error al generar criterios");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [adminToken]);

  function toggleAprobado(id) {
    setCriterios((prev) =>
      prev.map((c) => (c.id === id ? { ...c, aprobado: !c.aprobado } : c))
    );
  }

  const aprobados = criterios?.filter((c) => c.aprobado) ?? [];

  async function handleGenerar() {
    setSaving(true);
    setError("");
    try {
      const aprobaciones = criterios.map(({ id, aprobado }) => ({ id, aprobado }));
      await guardarAprobaciones(adminToken, aprobaciones);
      await generarInstrumento(adminToken);
      navigate(`/proyecto/${adminToken}/instrumento`);
    } catch (err) {
      setError(err.message || "Error al generar el instrumento");
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Layout>
        <Spinner label="Claude está derivando los criterios del marco referencial…" />
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-2xl">
        <div className="mb-8">
          <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Paso 1 de 3</p>
          <h1 className="text-2xl font-semibold text-gray-900">Revisa los criterios</h1>
          <p className="text-sm text-gray-500 mt-2">
            Aprueba los que reflejan el marco correctamente. Rechaza los que no apliquen.
            Necesitas al menos uno aprobado para continuar.
          </p>
        </div>

        {advertencia && (
          <div className="mb-6 px-4 py-3 bg-amber-50 border border-amber-200 rounded text-sm text-amber-800">
            <strong>Advertencia:</strong> {advertencia}
          </div>
        )}

        {error && (
          <div className="mb-6 px-4 py-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-4 mb-10">
          {criterios?.map((c) => (
            <div
              key={c.id}
              className={`border rounded-lg p-5 transition-colors ${
                c.aprobado ? "border-gray-200 bg-white" : "border-gray-100 bg-gray-50 opacity-60"
              }`}
            >
              <div className="flex items-start gap-4">
                <button
                  onClick={() => toggleAprobado(c.id)}
                  className={`mt-0.5 shrink-0 w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${
                    c.aprobado
                      ? "border-green-500 bg-green-500 text-white"
                      : "border-gray-300 bg-white"
                  }`}
                  aria-label={c.aprobado ? "Rechazar criterio" : "Aprobar criterio"}
                >
                  {c.aprobado && (
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-gray-900 mb-1">{c.texto}</h3>
                  <p className="text-sm text-gray-600 mb-3 leading-relaxed">{c.definicion}</p>
                  <blockquote className="border-l-2 border-gray-200 pl-3 text-xs text-gray-500 italic leading-relaxed">
                    "{c.cita_textual}"
                  </blockquote>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={handleGenerar}
            disabled={saving || aprobados.length === 0}
            className="px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Generando instrumento…" : `Generar instrumento (${aprobados.length} criterio${aprobados.length !== 1 ? "s" : ""})`}
          </button>
          {aprobados.length === 0 && (
            <p className="text-xs text-gray-400">Aprueba al menos un criterio</p>
          )}
        </div>
      </div>
    </Layout>
  );
}
