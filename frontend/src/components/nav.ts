import { Sparkles, CircleDot, Play, LayoutGrid } from "lucide-react";

export const NAV = [
  { path: "/add-model", label: "Add Model", icon: Sparkles },
  { path: "/train-model", label: "Train Model", icon: CircleDot },
  { path: "/run-model", label: "Run Model", icon: Play },
  { path: "/datasets", label: "Datasets", icon: LayoutGrid },
] as const;
