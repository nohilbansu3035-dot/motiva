import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Layers, Shirt, Sparkles, Clock, TrendingUp, FileImage } from "lucide-react";
import { useProjectStore } from "@/store/projectStore";

function Typewriter({ text, className }: { text: string; className?: string }) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    let i = 0;
    const t = setInterval(() => {
      i++;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(t);
    }, 35);
    return () => clearInterval(t);
  }, [text]);
  return (
    <span className={className}>
      {shown}
      <span className="inline-block w-[2px] h-[0.9em] bg-primary ml-1 align-middle animate-blink" />
    </span>
  );
}

const cards = [
  {
    to: "/flat-art",
    icon: Layers,
    title: "Flat Art Design",
    badge: "3-Part & 2-Part Layout",
    desc: "Upload flat textile artwork. AI segments motifs, figures, and textures. Auto-trace, color separate, export layered PSD with spot channels.",
  },
  {
    to: "/dress-to-design",
    icon: Shirt,
    title: "Dress to Design",
    badge: "AI Pattern Generation",
    desc: "Upload any saree or dress photo. AI extracts the pattern, intelligently creates seamless repeat even from non-repeating fabrics, and generates print-ready tile.",
  },
];

export default function Dashboard() {
  const recent = useProjectStore((s) => s.recent);
  useEffect(() => { document.title = "Dashboard — MOTIVA AI"; }, []);

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-12">
        <h1 className="text-4xl md:text-5xl font-display font-bold mb-3">
          <Typewriter text="Welcome to MOTIVA AI" />
        </h1>
        <p className="text-lg gold-text font-medium">Professional Textile Design Automation</p>
      </motion.div>

      <div className="grid md:grid-cols-2 gap-6 mb-16">
        {cards.map((c, i) => {
          const Icon = c.icon;
          return (
            <motion.div
              key={c.to}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 + i * 0.1 }}
            >
              <Link
                to={c.to}
                className="glass-card group p-8 block h-full transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-gold relative overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-gold-soft opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                <div className="relative">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-gold-soft border border-primary/20 flex items-center justify-center mb-5 group-hover:bg-gradient-gold transition-all">
                    <Icon className="w-7 h-7 text-primary group-hover:text-primary-foreground transition-colors" />
                  </div>
                  <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-surface-elevated border border-border text-text-secondary mb-4">
                    {c.badge}
                  </span>
                  <h3 className="text-2xl font-display font-semibold mb-3">{c.title}</h3>
                  <p className="text-text-secondary leading-relaxed text-sm">{c.desc}</p>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>

      <div className="gold-divider mb-10" />

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <h2 className="text-xl font-display font-semibold mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" /> Recent Projects
          </h2>
          {recent.length === 0 ? (
            <div className="glass-card p-8 text-center">
              <FileImage className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-text-secondary text-sm">No projects yet. Start by selecting a mode above.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recent.slice(0, 3).map((p) => (
                <div key={p.id} className="glass-card p-4 flex items-center justify-between hover:border-primary/30 transition">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-surface-elevated border border-border flex items-center justify-center">
                      <FileImage className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleDateString()} · {p.mode}</p>
                    </div>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full bg-surface-elevated border border-border text-text-secondary capitalize">{p.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="text-xl font-display font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" /> Quick Stats
          </h2>
          <div className="space-y-3">
            <div className="glass-card p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Projects</p>
              <p className="text-3xl font-display font-bold gold-text mt-1">{recent.length}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Time Saved</p>
              <p className="text-3xl font-display font-bold gold-text mt-1">{(recent.length * 2.5).toFixed(1)}h</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
