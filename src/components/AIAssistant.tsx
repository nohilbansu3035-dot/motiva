import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Send, Sparkles, X, Loader2, Mic } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";

type Msg = { role: "user" | "assistant"; content: string };

interface Ctx {
  open: boolean;
  toggle: () => void;
  setOpen: (v: boolean) => void;
  context: Record<string, unknown>;
  setContext: (c: Record<string, unknown>) => void;
}
const AssistantContext = createContext<Ctx | null>(null);

export const useAssistant = () => {
  const c = useContext(AssistantContext);
  if (!c) throw new Error("useAssistant must be used inside AssistantProvider");
  return c;
};

export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState<Record<string, unknown>>({});
  return (
    <AssistantContext.Provider value={{ open, setOpen, toggle: () => setOpen((v) => !v), context, setContext }}>
      {children}
    </AssistantContext.Provider>
  );
}

export function AssistantFAB() {
  const { toggle, open } = useAssistant();
  if (open) return null;
  return (
    <button
      onClick={toggle}
      aria-label="Open AI Assistant"
      className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-gradient-gold shadow-gold animate-pulse-gold hover:scale-105 transition-transform flex items-center justify-center"
    >
      <Sparkles className="w-6 h-6 text-primary-foreground" />
    </button>
  );
}

const QUICK = ["Remove background", "Enhance edges", "Change colors", "Smooth curves"];

export function AssistantPanel() {
  const { open, setOpen, context } = useAssistant();
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "Hi! I'm your **AI Design Assistant**. Tell me what to change — for example, *\"remove the red flowers\"* or *\"create a half-drop repeat\"*." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const send = useCallback(async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: Msg = { role: "user", content: text.trim() };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setLoading(true);

    const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-assistant`;
    let assistant = "";
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ messages: [...messages, userMsg], context }),
      });
      if (resp.status === 429) { toast.error("Rate limit reached. Please wait a moment."); setLoading(false); return; }
      if (resp.status === 402) { toast.error("AI credits exhausted. Add credits in workspace settings."); setLoading(false); return; }
      if (!resp.ok || !resp.body) throw new Error("stream failed");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let done = false;
      // create assistant placeholder
      setMessages((m) => [...m, { role: "assistant", content: "" }]);

      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, nl); buf = buf.slice(nl + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const j = line.slice(6).trim();
          if (j === "[DONE]") { done = true; break; }
          try {
            const p = JSON.parse(j);
            const c = p.choices?.[0]?.delta?.content;
            if (c) {
              assistant += c;
              setMessages((m) => m.map((mm, i) => i === m.length - 1 ? { ...mm, content: assistant } : mm));
            }
          } catch { buf = line + "\n" + buf; break; }
        }
      }
    } catch (e) {
      console.error(e);
      toast.error("AI assistant failed. Please try again.");
      setMessages((m) => [...m, { role: "assistant", content: "Sorry, something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
    }
  }, [loading, messages, context]);

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: 420 }} animate={{ x: 0 }} exit={{ x: 420 }}
          transition={{ type: "spring", damping: 28, stiffness: 260 }}
          className="fixed top-0 right-0 h-full w-[400px] z-50 glass-card-glow rounded-none rounded-l-2xl border-l border-border flex flex-col"
        >
          <header className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-gold flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-primary-foreground" />
              </div>
              <h2 className="font-display font-semibold gold-text text-lg">AI Design Assistant</h2>
            </div>
            <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-surface-elevated text-text-secondary">
              <X className="w-4 h-4" />
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                  m.role === "user"
                    ? "bg-gradient-gold text-primary-foreground rounded-tr-sm"
                    : "bg-surface-elevated border border-border rounded-tl-sm"
                }`}>
                  {m.role === "assistant" ? (
                    <div className="prose prose-sm prose-invert max-w-none prose-p:my-1 prose-p:leading-relaxed">
                      <ReactMarkdown>{m.content || "…"}</ReactMarkdown>
                    </div>
                  ) : (
                    m.content
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="w-3 h-3 animate-spin text-primary" /> Thinking…
              </div>
            )}
          </div>

          <div className="px-5 pb-3 flex flex-wrap gap-1.5">
            {QUICK.map((q) => (
              <button key={q} onClick={() => send(q)} disabled={loading}
                className="text-xs px-2.5 py-1 rounded-full border border-border bg-surface-elevated/60 text-text-secondary hover:border-primary/40 hover:text-primary transition disabled:opacity-50">
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="p-4 border-t border-border flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about your design…"
              className="flex-1 bg-surface-elevated border border-border rounded-lg px-4 py-2.5 text-sm placeholder:text-muted-foreground focus-gold"
            />
            <button type="button" className="p-2.5 rounded-lg border border-border text-text-secondary hover:text-primary hover:border-primary/40 transition" title="Voice input (coming soon)">
              <Mic className="w-4 h-4" />
            </button>
            <button type="submit" disabled={loading || !input.trim()}
              className="p-2.5 rounded-lg bg-gradient-gold text-primary-foreground shadow-gold disabled:opacity-50 disabled:cursor-not-allowed hover:brightness-110 transition">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
