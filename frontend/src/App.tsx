import { Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import Home from "./pages/Home";
import AddModel from "./pages/AddModel";
import TrainModel from "./pages/TrainModel";
import RunModel from "./pages/RunModel";
import Datasets from "./pages/Datasets";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/add-model" element={<AddModel />} />
        <Route path="/train-model" element={<TrainModel />} />
        <Route path="/run-model" element={<RunModel />} />
        <Route path="/datasets" element={<Datasets />} />
      </Routes>
    </AppShell>
  );
}
