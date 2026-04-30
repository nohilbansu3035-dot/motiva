import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

export function MobileGate({ children }: { children: React.ReactNode }) {
  const [w, setW] = useState(typeof window !== "undefined" ? window.innerWidth : 1280);
  useEffect(() => {
    const f = () => setW(window.innerWidth);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);

  if (w < 768) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-gradient-gold flex items-center justify-center shadow-gold mb-6">
          <Sparkles className="w-7 h-7 text-primary-foreground" />
        </div>
        <h1 className="text-2xl font-display font-bold gold-text mb-2">Desktop Only</h1>
        <p className="text-text-secondary max-w-xs">
          MOTIVA AI is a precision design tool optimized for desktop. Please open this app on a larger screen.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}
