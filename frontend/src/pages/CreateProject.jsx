import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { crearProyecto } from "../api.js";
import Layout from "../components/Layout.jsx";

export default function CreateProject() {
  const navigate = useNavigate();
  const [nombre, setNombre] = useState("");
  const [marco, setMarco] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    if (!nombre.trim() || !marco.trim()) return;
    setError("");
    setLoading(true);

    try {
      const { codigo, admin_token } = await crearProyecto(nombre.trim(), marco.trim());
      // El admin_token NO se guarda en localStorage. Solo vive en la URL.
      navigate(`/proyecto/${admin_token}/criterios`, {
        state: { codigo },
      });
    } catch (err) {
      setError(err.message || "Error al crear el proyecto. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout>
      <div className="max-w-xl">
        <h1 className="text-2xl font-semibold text-gray-900 mb-2">Nuevo proyecto</h1>
        <p className="text-gray-500 mb-10 text-sm">
          Pega el marco referencial completo. Claude derivará los criterios a partir de él.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Nombre del proyecto
            </label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={255}
              required
              placeholder="Ej: Competencias de liderazgo 2025"
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-gray-500 placeholder-gray-400"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Marco referencial
            </label>
            <textarea
              value={marco}
              onChange={(e) => setMarco(e.target.value)}
              maxLength={15000}
              required
              rows={14}
              placeholder="Pega aquí el texto completo del marco referencial..."
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-gray-500 placeholder-gray-400 resize-y font-mono leading-relaxed"
            />
            <p className="mt-1 text-xs text-gray-400 text-right">
              {marco.length.toLocaleString()} / 15.000 caracteres
            </p>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading || !nombre.trim() || !marco.trim()}
            className="px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Creando proyecto…" : "Derivar criterios"}
          </button>
        </form>
      </div>
    </Layout>
  );
}
