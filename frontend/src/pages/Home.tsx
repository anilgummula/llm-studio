import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui";
import { NAV } from "../components/nav";

export default function Home() {
  const navigate = useNavigate();
  return (
    <div className="pt-[6%]">
      <div className="mb-11 text-center">
        <div className="mb-3.5 text-[13px] font-medium tracking-wide text-accent">&#9670; LLM STUDIO</div>
        <div className="text-2xl font-semibold text-text">What do you want to do?</div>
      </div>
      <div className="mx-auto grid max-w-[480px] grid-cols-2 gap-3.5">
        {NAV.map((n) => (
          <Card key={n.path} onClick={() => navigate(n.path)} className="text-center">
            <n.icon size={20} className="mx-auto mb-3 text-accent" />
            <div className="text-sm font-medium text-text">{n.label}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}
