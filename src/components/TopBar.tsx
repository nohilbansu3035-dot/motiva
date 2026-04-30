import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronRight, LogOut, Settings, Sparkles } from "lucide-react";
import { clearAuth } from "@/lib/auth";
import { useAssistant } from "@/components/AIAssistant";

const labels: Record<string, string> = {
  dashboard: "Dashboard",
  "flat-art": "Flat Art Design",
  "dress-to-design": "Dress to Design",
  settings: "Settings",
};

export function TopBar() {
  const navigate = useNavigate();
  const loc = useLocation();
  const parts = loc.pathname.split("/").filter(Boolean);
  const { toggle } = useAssistant();

  const logout = () => { clearAuth(); navigate("/", { replace: true }); };

  return (
    <header className="h-16 border-b border-border bg-background/70 backdrop-blur-xl sticky top-0 z-40">
      <div className="h-full px-6 flex items-center justify-between gap-4">
        <Link to="/dashboard" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-gold flex items-center justify-center shadow-gold">
            <Sparkles className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="font-display font-semibold text-lg gold-text">MOTIVA AI</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1.5 text-sm text-text-secondary">
          {parts.map((p, i) => (
            <span key={i} className="flex items-center gap-1.5">
              {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />}
              <span className={i === parts.length - 1 ? "text-foreground font-medium" : ""}>
                {labels[p] || p}
              </span>
            </span>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={toggle}
            className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg border border-border hover:border-primary/40 hover:bg-surface-elevated text-sm transition-all"
          >
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-text-secondary">AI Assistant</span>
          </button>
          <Link to="/settings" className="p-2 rounded-lg hover:bg-surface-elevated text-text-secondary hover:text-foreground transition">
            <Settings className="w-4 h-4" />
          </Link>
          <button onClick={logout} className="p-2 rounded-lg hover:bg-surface-elevated text-text-secondary hover:text-destructive transition" title="Logout">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
