import { BrowserRouter, Route, Routes } from "react-router-dom";
import AdminPanel from "./pages/AdminPanel.jsx";
import CreateProject from "./pages/CreateProject.jsx";
import Home from "./pages/Home.jsx";
import ParticipantEval from "./pages/ParticipantEval.jsx";
import ProjectActivated from "./pages/ProjectActivated.jsx";
import Result from "./pages/Result.jsx";
import ReviewCriteria from "./pages/ReviewCriteria.jsx";
import ReviewInstrument from "./pages/ReviewInstrument.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/nuevo" element={<CreateProject />} />
        <Route path="/proyecto/:adminToken/criterios" element={<ReviewCriteria />} />
        <Route path="/proyecto/:adminToken/instrumento" element={<ReviewInstrument />} />
        <Route path="/proyecto/:adminToken/activado" element={<ProjectActivated />} />
        <Route path="/proyecto/:adminToken/admin" element={<AdminPanel />} />
        <Route path="/p/:codigo" element={<ParticipantEval />} />
        <Route path="/p/:codigo/resultado/:respuestaId" element={<Result />} />
      </Routes>
    </BrowserRouter>
  );
}
