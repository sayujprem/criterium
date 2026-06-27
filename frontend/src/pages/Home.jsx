import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout.jsx";

export default function Home() {
  const navigate = useNavigate();

  return (
    <Layout>
      <div className="max-w-lg">
        <h1 className="text-4xl font-semibold text-gray-900 mb-4">Criterium</h1>
        <p className="text-lg text-gray-500 mb-12 leading-relaxed">
          Genera evaluaciones criteriales a partir de cualquier marco referencial.
          Los participantes se autoevalúan y reciben un diagnóstico y un plan de mejora.
        </p>

        <button
          onClick={() => navigate("/nuevo")}
          className="px-6 py-3 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-700 transition-colors"
        >
          Crear proyecto nuevo
        </button>

        <p className="mt-8 text-xs text-gray-400">
          ¿Ya tienes un enlace de administración? Ábrelo directamente desde tu navegador.
        </p>
      </div>
    </Layout>
  );
}
