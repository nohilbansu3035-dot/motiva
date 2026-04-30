import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Lock, Loader2, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { isAuthed, setAuthed } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export default function Login() {
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (isAuthed()) navigate("/dashboard", { replace: true });
    document.title = "MOTIVA AI — Sign In";
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pw || loading) return;
    setLoading(true); setError(false);
    try {
      const { data, error: err } = await supabase.functions.invoke("verify-password", { body: { password: pw } });
      if (err || !data?.ok) {
        setError(true); setShake(true); setTimeout(() => setShake(false), 600);
      } else {
        setAuthed();
        navigate("/dashboard", { replace: true });
      }
    } catch {
      setError(true); setShake(true); setTimeout(() => setShake(false), 600);
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-radial pointer-events-none" />
      <div className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: "radial-gradient(circle at 1px 1px, hsl(var(--primary)) 1px, transparent 0)", backgroundSize: "32px 32px" }} />

      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
        className={`glass-card-glow w-full max-w-md p-10 relative ${shake ? "animate-shake" : ""}`}
      >
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-gold flex items-center justify-center shadow-gold mb-5">
            <Sparkles className="w-7 h-7 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-display font-bold gold-text">MOTIVA AI</h1>
          <p className="text-text-secondary text-sm mt-2">Professional Textile Design Automation</p>
        </div>

        <form onSubmit={submit} className="space-y-5">
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="password"
              autoFocus
              value={pw}
              onChange={(e) => { setPw(e.target.value); setError(false); }}
              placeholder="Enter access password"
              className="w-full bg-surface-elevated border border-border rounded-lg pl-11 pr-4 py-3.5 text-sm placeholder:text-muted-foreground focus-gold"
            />
          </div>

          {error && (
            <p className="text-destructive text-sm text-center font-medium">Access Denied — Invalid password</p>
          )}

          <button
            type="submit"
            disabled={loading || !pw}
            className="w-full bg-gradient-gold text-primary-foreground font-semibold py-3.5 rounded-lg shadow-gold hover:shadow-[0_15px_50px_-10px_hsl(46_65%_52%/0.5)] hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Enter Studio"}
          </button>
        </form>

        <div className="gold-divider mt-8 mb-4" />
        <p className="text-xs text-center text-muted-foreground">Authorized access only</p>
      </motion.div>
    </div>
  );
}
