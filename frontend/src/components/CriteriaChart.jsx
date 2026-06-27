/**
 * Gráfico de barras CSS puro — muestra el nivel elegido por criterio.
 * No usa ninguna librería externa.
 */

const NIVEL_LABELS = { 1: "Inicial", 2: "En desarrollo", 3: "Competente", 4: "Experto" };
const NIVEL_COLORS = {
  1: "#ef4444",
  2: "#f97316",
  3: "#3b82f6",
  4: "#22c55e",
};

export default function CriteriaChart({ criterios, respuestas }) {
  return (
    <div className="space-y-5">
      {criterios.map((c) => {
        const nivel = respuestas[c.id] ?? 0;
        return (
          <div key={c.id}>
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-sm font-medium text-gray-800">{c.texto}</span>
              <span
                className="text-xs font-semibold ml-2 shrink-0"
                style={{ color: NIVEL_COLORS[nivel] }}
              >
                {nivel > 0 ? `Nivel ${nivel} — ${NIVEL_LABELS[nivel]}` : "Sin respuesta"}
              </span>
            </div>
            <div className="flex gap-1">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-5 flex-1 rounded-sm transition-colors"
                  style={{
                    backgroundColor: n <= nivel ? NIVEL_COLORS[nivel] : "#E5E7EB",
                  }}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
