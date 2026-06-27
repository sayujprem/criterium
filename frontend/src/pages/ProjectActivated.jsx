import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getProyectoAdmin } from "../api.js";
import Layout from "../components/Layout.jsx";

export default function ProjectActivated() {
  const { adminToken } = useParams();
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [copiadoAdmin, setCopiadoAdmin] = useState(false);

  useEffect(() => {
    getProyectoAdmin(adminToken).then((data) => setCodigo(data.codigo)).catch(() => {});
  }, [adminToken]);

  const urlParticipante = codigo ? `${window.location.origin}/p/${codigo}` : "";
  const urlAdmin = `${window.location.origin}/proyecto/${adminToken}/admin`;

  function copiarParticipante() {
    navigator.clipboard.writeText(urlParticipante).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    });
  }

  function copiarAdmin() {
    navigator.clipboard.writeText(urlAdmin).then(() => {
      setCopiadoAdmin(true);
      setTimeout(() => setCopiadoAdmin(false), 2000);
    });
  }

  return (
    <Layout>
      <div className="max-w-lg">
        <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Paso 3 de 3</p>
        <h1 className="text-2xl font-semibold text-gray-900 mb-2">Proyecto activado</h1>
        <p className="text-sm text-gray-500 mb-10">
          Tu proyecto está listo. Comparte el enlace de participante con tu equipo.
        </p>

        {/* Enlace de participante */}
        <div className="mb-8">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">
            Enlace para participantes
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded px-3 py-2 text-gray-700 break-all">
              {urlParticipante || "Cargando…"}
            </code>
            <button
              onClick={copiarParticipante}
              disabled={!urlParticipante}
              className="shrink-0 px-3 py-2 border border-gray-300 rounded text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              {copiado ? "¡Copiado!" : "Copiar"}
            </button>
          </div>
        </div>

        {/* AVISO PROMINENTE del enlace de admin */}
        <div className="mb-8 p-5 bg-amber-50 border-2 border-amber-300 rounded-lg">
          <p className="text-sm font-bold text-amber-900 mb-2 flex items-center gap-2">
            <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            Guarda este enlace de administración ahora
          </p>
          <p className="text-xs text-amber-800 mb-3 leading-relaxed">
            Este es el único momento en que puedes verlo. Si lo pierdes,{" "}
            <strong>no podrás recuperarlo</strong>. Guárdalo en un lugar seguro antes de cerrar esta página.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs bg-white border border-amber-200 rounded px-3 py-2 text-gray-700 break-all">
              {urlAdmin}
            </code>
            <button
              onClick={copiarAdmin}
              className="shrink-0 px-3 py-2 bg-amber-600 text-white rounded text-xs font-medium hover:bg-amber-700 transition-colors"
            >
              {copiadoAdmin ? "¡Copiado!" : "Copiar"}
            </button>
          </div>
        </div>

        <button
          onClick={() => navigate(`/proyecto/${adminToken}/admin`)}
          className="px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-700 transition-colors"
        >
          Ir al panel de administración
        </button>
      </div>
    </Layout>
  );
}
