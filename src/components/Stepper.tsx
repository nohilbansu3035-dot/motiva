import { Check } from "lucide-react";

export interface Step { key: string; title: string; }

interface Props {
  steps: Step[];
  current: number;
  onSelect?: (i: number) => void;
}

export function Stepper({ steps, current, onSelect }: Props) {
  return (
    <ol className="space-y-1">
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={s.key}>
            <button
              onClick={() => onSelect?.(i)}
              disabled={i > current}
              className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                active ? "bg-gradient-gold-soft border border-primary/30" :
                done ? "hover:bg-surface-elevated text-text-secondary" :
                "text-muted-foreground cursor-not-allowed"
              }`}
            >
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 border ${
                active ? "bg-gradient-gold text-primary-foreground border-transparent shadow-gold" :
                done ? "bg-surface-elevated border-primary/40 text-primary" :
                "border-border bg-surface text-muted-foreground"
              }`}>
                {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
              </span>
              <span className={`text-sm ${active ? "font-semibold text-foreground" : "font-medium"}`}>{s.title}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
