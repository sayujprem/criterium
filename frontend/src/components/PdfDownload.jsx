import { jsPDF } from "jspdf";

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function addWrappedText(doc, text, x, y, maxWidth, lineHeight = 6) {
  const lines = doc.splitTextToSize(text, maxWidth);
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

export default function PdfDownload({ nombre, nombreProyecto, criterios, respuestas, diagnostico, plan, fechaEnvio }) {
  function descargar() {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const margin = 20;
    const pageWidth = 210;
    const usable = pageWidth - margin * 2;
    let y = margin;

    // ── Cabecera ─────────────────────────────────────────────────────────────
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("Criterium", margin, y);
    y += 8;

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80);
    doc.text(`Diagnóstico de ${nombre}`, margin, y);
    y += 5;
    doc.text(`Proyecto: ${nombreProyecto}`, margin, y);
    y += 5;
    if (fechaEnvio) {
      doc.text(`Fecha: ${formatDate(fechaEnvio)}`, margin, y);
    }
    y += 8;

    doc.setDrawColor(200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    // ── Aviso de autopercepción ───────────────────────────────────────────────
    doc.setFillColor(254, 243, 199);
    doc.roundedRect(margin, y, usable, 10, 2, 2, "F");
    doc.setFontSize(9);
    doc.setTextColor(120, 80, 0);
    doc.text(
      "⚠  Este diagnóstico refleja la autopercepción del participante, no una medición objetiva.",
      margin + 3,
      y + 6.5
    );
    y += 16;

    // ── Gráfico de criterios ──────────────────────────────────────────────────
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(20);
    doc.text("Resumen por criterio", margin, y);
    y += 7;

    const NIVEL_LABELS = { 1: "Inicial", 2: "En desarrollo", 3: "Competente", 4: "Experto" };
    const NIVEL_COLORS = {
      1: [239, 68, 68],
      2: [249, 115, 22],
      3: [59, 130, 246],
      4: [34, 197, 94],
    };
    const barTotal = usable - 40;
    const barH = 5;
    const gap = 1.2;

    for (const c of criterios) {
      if (y > 270) { doc.addPage(); y = margin; }
      const nivel = respuestas[c.id] ?? 0;
      const color = NIVEL_COLORS[nivel] || [200, 200, 200];

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(40);
      doc.text(c.texto.slice(0, 55), margin, y + barH / 2 + 2);

      const barX = margin + 40;
      for (let n = 1; n <= 4; n++) {
        const segW = (barTotal - gap * 3) / 4;
        const xn = barX + (n - 1) * (segW + gap);
        if (n <= nivel) {
          doc.setFillColor(...color);
        } else {
          doc.setFillColor(229, 231, 235);
        }
        doc.roundedRect(xn, y, segW, barH, 1, 1, "F");
      }

      doc.setFontSize(7.5);
      doc.setTextColor(...color);
      doc.text(
        nivel > 0 ? `N${nivel} ${NIVEL_LABELS[nivel]}` : "—",
        barX + barTotal + 2,
        y + barH / 2 + 2
      );
      y += barH + 5;
    }

    y += 4;
    doc.setDrawColor(220);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    // ── Diagnóstico ───────────────────────────────────────────────────────────
    if (y > 250) { doc.addPage(); y = margin; }
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(20);
    doc.text("Diagnóstico", margin, y);
    y += 7;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(40);
    const diagParrafos = (diagnostico || "").split("\n\n");
    for (const parrafo of diagParrafos) {
      if (y > 270) { doc.addPage(); y = margin; }
      y = addWrappedText(doc, parrafo.trim(), margin, y, usable) + 4;
    }

    // ── Plan de mejora ────────────────────────────────────────────────────────
    if (plan && plan.length > 0) {
      y += 4;
      if (y > 250) { doc.addPage(); y = margin; }
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(20);
      doc.text("Plan de mejora", margin, y);
      y += 7;

      for (const item of plan) {
        if (y > 260) { doc.addPage(); y = margin; }
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(40);
        doc.text(`${item.criterio_nombre} (Nivel ${item.nivel_actual})`, margin, y);
        y += 6;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        for (const accion of item.acciones || []) {
          if (y > 270) { doc.addPage(); y = margin; }
          y = addWrappedText(doc, `• ${accion}`, margin + 3, y, usable - 3) + 2;
        }
        y += 3;
      }
    }

    // ── Pie ───────────────────────────────────────────────────────────────────
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(160);
      doc.text(`Criterium — Página ${i} de ${totalPages}`, margin, 290);
    }

    doc.save(`criterium_${nombre.replace(/\s+/g, "_").toLowerCase()}.pdf`);
  }

  return (
    <button
      onClick={descargar}
      className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-700 transition-colors"
    >
      Descargar PDF
    </button>
  );
}
