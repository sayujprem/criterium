import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getProyectoPublico, getRespuestaParticipante } from "../api.js";
import CriteriaChart from "../components/CriteriaChart.jsx";
import Layout from "../components/Layout.jsx";
import PdfDownload from "../components/PdfDownload.jsx";
import Spinner from "../components/Spinner.jsx";

export default function Result() {
  const { codigo, respuestaId } = useParams();
  const [data, setData] = useState(null);
  const [proyecto, setProyecto] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Carga resultado y proyecto en paralelo
        const [respData, proyData] = await Promise.all([
          getRespuestaParticipante(codigo, respuestaId),
          getProyectoPublico(codigo),
        ]);
        if (!cancelled) {
          setData(respData);
          setProyecto(proyData);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Error al cargar el resultado");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [codigo, respuestaId]);

  if (loading) return <Layout><Spinner label="Cargando tu resultado…" /></Layout>;

  if (error) {
    return (
      <Layout>
        <p className="text-sm text-red-600">{error}</p>
      </Layout>
    );
  }

  const criteriosAprobados = (proyecto?.criterios ?? []).filter((c) => c.aprobado);

  return (
    <Layout maxWidth="max-w-2xl">
      <div className="mb-10">
        <h1 className="text-2xl font-semibold text-gray-900 mb-1">
          Resultados — {data.nombre}
        </h1>
        <p className="text-sm text-gray-500">{proyecto?.nombre}</p>
      </div>

      {/* Aviso de autopercepción — siempre visible */}
      <div className="mb-8 flex gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg">
        <svg className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        </svg>
        <p className="text-sm text-amber-800 leading-relaxed">
          Este diagnóstico refleja tu <strong>autopercepción</strong>, no una medición objetiva de tu desempeño.
          Úsalo como punto de partida para la reflexión y el desarrollo.
        </p>
      </div>

      {/* Gráfico */}
      <section className="mb-10">
        <h2 className="text-base font-semibold text-gray-900 mb-5">Resumen por criterio</h2>
        <CriteriaChart criterios={criteriosAprobados} respuestas={data.respuestas} />
      </section>

      <hr className="border-gray-100 mb-10" />

      {/* Diagnóstico */}
      <section className="mb-10">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Diagnóstico</h2>
        <div className="prose-criterium text-sm text-gray-700 leading-relaxed whitespace-pre-line">
          {data.diagnostico}
        </div>
      </section>

      {/* Plan de mejora */}
      {data.plan?.length > 0 && (
        <>
          <hr className="border-gray-100 mb-10" />
          <section className="mb-10">
            <h2 className="text-base font-semibold text-gray-900 mb-1">Plan de mejora</h2>
            <p className="text-xs text-gray-400 mb-5">
              Enfocado en los criterios donde tu nivel es 1 o 2.
            </p>
            <div className="space-y-7">
              {data.plan.map((item) => (
                <div key={item.criterio_id}>
                  <div className="flex items-baseline gap-2 mb-2">
                    <h3 className="text-sm font-semibold text-gray-900">{item.criterio_nombre}</h3>
                    <span className="text-xs text-gray-400">Nivel actual: {item.nivel_actual}</span>
                  </div>
                  <ul className="space-y-1.5">
                    {item.acciones.map((accion, idx) => (
                      <li key={idx} className="flex gap-2.5 text-sm text-gray-700 leading-relaxed">
                        <span className="text-gray-300 shrink-0 mt-0.5">•</span>
                        {accion}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      <hr className="border-gray-100 mb-8" />

      <PdfDownload
        nombre={data.nombre}
        nombreProyecto={proyecto?.nombre ?? ""}
        criterios={criteriosAprobados}
        respuestas={data.respuestas}
        diagnostico={data.diagnostico}
        plan={data.plan}
        fechaEnvio={data.enviado_en}
      />
    </Layout>
  );
}
