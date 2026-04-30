import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Stepper, Step } from "@/components/Stepper";
import { Dropzone } from "@/components/Dropzone";
import { PhotopeaModal } from "@/components/PhotopeaModal";
import { Pencil, Loader2, ArrowRight, Sparkles, Download, RefreshCw, CheckCircle2 } from "lucide-react";
import { ReactCompareSlider, ReactCompareSliderImage } from "react-compare-slider";
import { toast } from "sonner";
import { useProjectStore } from "@/store/projectStore";

const STEPS: Step[] = [
  { key: "upload", title: "Upload Garment" },
  { key: "correct", title: "Perspective Correction" },
  { key: "pattern", title: "Pattern & Repeat" },
  { key: "blend", title: "Seam Blending" },
  { key: "restore", title: "Cleanup & Restore" },
  { key: "trace", title: "Auto Tracing" },
  { key: "colors", title: "Color Separation" },
  { key: "export", title: "Export" },
];

const GARMENTS = ["Saree", "Dress Front", "Dress Back", "Fabric Swatch", "Dupatta", "Other"];

export default function DressToDesignMode() {
  const [step, setStep] = useState(0);
  const [garment, setGarment] = useState("Saree");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [photopea, setPhotopea] = useState<{ open: boolean; layer?: string }>({ open: false });
  const [repeatType, setRepeatType] = useState<"Straight" | "Half-Drop" | "Brick" | "Random">("Half-Drop");
  const [hasRepeat] = useState(false);
  const upsert = useProjectStore((s) => s.upsertRecent);

  useEffect(() => { document.title = "Dress to Design — MOTIVA AI"; }, []);

  const handleFile = (file: File, dataUrl: string) => {
    setImageUrl(dataUrl);
    upsert({ id: crypto.randomUUID(), name: file.name, mode: "dress-to-design", createdAt: Date.now(), status: "draft" });
  };

  const runProcess = (next: number, label: string) => {
    setProcessing(true);
    toast.loading(label, { id: "proc" });
    setTimeout(() => { setProcessing(false); setStep(next); toast.success("Done", { id: "proc" }); }, 1600);
  };

  return (
    <div className="flex h-[calc(100vh-4rem)]">
      <aside className="w-72 border-r border-border bg-background/50 backdrop-blur-xl p-5 flex-shrink-0 overflow-y-auto">
        <div className="mb-6">
          <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Mode</p>
          <h2 className="font-display font-semibold text-lg">Dress to Design</h2>
        </div>
        <Stepper steps={STEPS} current={step} onSelect={(i) => i <= step && setStep(i)} />
      </aside>

      <section className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-auto p-8 flex items-center justify-center bg-black/40 relative">
          <div className="absolute inset-0 opacity-[0.04] pointer-events-none"
            style={{ backgroundImage: "linear-gradient(hsl(var(--primary)/.5) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)/.5) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
          <AnimatePresence mode="wait">
            {!imageUrl ? (
              <motion.div key="drop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full max-w-2xl">
                <Dropzone onFile={handleFile} hint="Saree, dress, or fabric photo — JPG/PNG up to 100MB" />
              </motion.div>
            ) : (
              <motion.div key="canvas" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="relative">
                {step >= 2 ? (
                  <div className="grid grid-cols-3 gap-1 p-2 bg-black border border-border rounded-lg">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <img key={i} src={imageUrl} alt="repeat" className="w-32 h-32 object-cover rounded" />
                    ))}
                  </div>
                ) : (
                  <img src={imageUrl} alt="garment" className="max-w-full max-h-[70vh] rounded-lg shadow-elevated border border-border" />
                )}
                {step === 1 && [0, 1, 2, 3].map((i) => (
                  <div key={i} className="absolute w-4 h-4 rounded-full bg-primary border-2 border-background shadow-gold cursor-move"
                    style={{ top: i < 2 ? 20 : "auto", bottom: i >= 2 ? 20 : "auto", left: i % 2 === 0 ? 20 : "auto", right: i % 2 === 1 ? 20 : "auto" }} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      <aside className="w-96 border-l border-border bg-background/50 backdrop-blur-xl p-6 overflow-y-auto flex-shrink-0">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            {step === 0 && (
              <>
                <h3 className="font-display text-xl font-semibold">Upload Garment</h3>
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Garment Type</p>
                  <div className="flex flex-wrap gap-1.5">
                    {GARMENTS.map((g) => (
                      <button key={g} onClick={() => setGarment(g)}
                        className={`text-xs px-2.5 py-1.5 rounded-full border transition ${garment === g ? "border-primary bg-gradient-gold-soft text-primary" : "border-border hover:border-primary/40"}`}>
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
                {imageUrl && <PrimaryButton onClick={() => setStep(1)}>Continue</PrimaryButton>}
              </>
            )}

            {step === 1 && (
              <>
                <h3 className="font-display text-xl font-semibold">Perspective Correction</h3>
                <p className="text-sm text-text-secondary">Place 4 markers on a flat visible repeat section.</p>
                <button className="w-full text-sm py-2.5 rounded-lg border border-border hover:border-primary/40 hover:text-primary transition">
                  Auto-Detect Pattern Region
                </button>
                <PrimaryButton onClick={() => runProcess(2, "Applying perspective correction…")} loading={processing}>
                  Apply Correction
                </PrimaryButton>
              </>
            )}

            {step === 2 && (
              <>
                <h3 className="font-display text-xl font-semibold">Pattern & Repeat Generation</h3>
                <div className="glass-card-glow p-4">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Repeat Type Detected</p>
                  <p className="text-2xl font-display font-bold gold-text">
                    {hasRepeat ? "Structured" : "No Repeat"}
                  </p>
                  <p className="text-xs text-text-secondary mt-2">
                    {hasRepeat ? "Tile dimensions: 480×480 px" : "AI will generate intelligent repeat from visual pattern analysis."}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Repeat Style</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["Straight", "Half-Drop", "Brick", "Random"] as const).map((r) => (
                      <button key={r} onClick={() => setRepeatType(r)}
                        className={`px-3 py-2 rounded-lg border text-sm transition ${repeatType === r ? "border-primary bg-gradient-gold-soft" : "border-border hover:border-primary/40"}`}>
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <Slider label="Density" value={50} max={100} />
                <button onClick={() => setPhotopea({ open: true, layer: "Repeat tile" })}
                  className="w-full text-xs flex items-center justify-center gap-1.5 py-2 rounded-md border border-border hover:border-primary/40 hover:text-primary transition">
                  <Pencil className="w-3.5 h-3.5" /> Edit Repeat in Photopea
                </button>
                <PrimaryButton onClick={() => runProcess(3, "Generating seamless repeat…")} loading={processing}>
                  Generate Repeat
                </PrimaryButton>
              </>
            )}

            {step === 3 && (
              <>
                <h3 className="font-display text-xl font-semibold">Seam Blending</h3>
                <Slider label="Blend width" value={12} max={50} />
                <button className="w-full text-sm py-2.5 rounded-lg border border-border hover:border-primary/40 transition">
                  Toggle seam visibility
                </button>
                <PrimaryButton onClick={() => runProcess(4, "Refining seams…")} loading={processing}>
                  Refine Seams
                </PrimaryButton>
              </>
            )}

            {step === 4 && (
              <>
                <h3 className="font-display text-xl font-semibold">Cleanup & Restoration</h3>
                <p className="text-sm text-text-secondary">Removing lighting gradients, fold shadows, and body contours.</p>
                {imageUrl && (
                  <div className="rounded-lg overflow-hidden border border-border">
                    <ReactCompareSlider
                      itemOne={<ReactCompareSliderImage src={imageUrl} alt="before" />}
                      itemTwo={<ReactCompareSliderImage src={imageUrl} alt="after" style={{ filter: "saturate(1.3) brightness(1.05)" }} />}
                    />
                  </div>
                )}
                <button onClick={() => setPhotopea({ open: true, layer: "Cleanup layer" })}
                  className="w-full text-sm flex items-center justify-center gap-2 py-2.5 rounded-lg border border-border hover:border-primary/40 hover:text-primary transition">
                  <Pencil className="w-4 h-4" /> Edit in Photopea
                </button>
                <PrimaryButton onClick={() => runProcess(5, "Cleaning up image…")} loading={processing}>
                  Continue
                </PrimaryButton>
              </>
            )}

            {step === 5 && (
              <>
                <h3 className="font-display text-xl font-semibold">Auto Tracing</h3>
                <Slider label="Threshold" value={128} max={255} />
                <Slider label="Smoothing" value={10} max={20} />
                <PrimaryButton onClick={() => runProcess(6, "Vectorizing…")} loading={processing}>
                  Run Auto Trace
                </PrimaryButton>
              </>
            )}

            {step === 6 && (
              <>
                <h3 className="font-display text-xl font-semibold">Color Separation</h3>
                <div className="grid grid-cols-4 gap-2">
                  {["#D4AF37", "#B76E79", "#7B2D26", "#F5E6D3", "#2C1810", "#8B4513", "#FFD700", "#1C1C1C"].map((c) => (
                    <div key={c} className="rounded-lg border border-border overflow-hidden">
                      <div className="aspect-square" style={{ background: c }} />
                      <p className="text-[10px] font-mono text-center py-1 text-text-secondary">{c}</p>
                    </div>
                  ))}
                </div>
                <PrimaryButton onClick={() => runProcess(7, "Generating layers…")} loading={processing}>
                  Generate Color Layers
                </PrimaryButton>
              </>
            )}

            {step === 7 && (
              <>
                <h3 className="font-display text-xl font-semibold">Export</h3>
                <div className="glass-card p-4 space-y-3">
                  {["Repeat_Tile.psd", "Color_Layers.psd", "Final_Composite.psd"].map((f) => (
                    <div key={f} className="flex items-center justify-between text-sm">
                      <span className="font-mono">{f}</span>
                      <button className="text-primary hover:underline text-xs flex items-center gap-1">
                        <Download className="w-3 h-3" /> Download
                      </button>
                    </div>
                  ))}
                </div>
                <div className="glass-card p-4 text-sm space-y-2">
                  <Row label="Seamless tile" value={<CheckCircle2 className="w-4 h-4 text-success inline" />} />
                  <Row label="Color fidelity" value="97.4%" />
                </div>
                <button className="w-full bg-gradient-gold text-primary-foreground font-semibold py-3 rounded-lg shadow-gold hover:brightness-110 flex items-center justify-center gap-2"
                  onClick={() => toast.success("Export simulated")}>
                  <Download className="w-4 h-4" /> Download All as ZIP
                </button>
                <button onClick={() => { setStep(0); setImageUrl(null); }}
                  className="w-full text-sm py-2.5 rounded-lg border border-border hover:border-primary/40 hover:text-primary transition flex items-center justify-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5" /> Start New Project
                </button>
              </>
            )}

            <div className="glass-card p-3 flex items-start gap-2 text-xs">
              <Sparkles className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
              <p className="text-text-secondary">Try the AI Assistant: <em>"create a half-drop repeat"</em>, <em>"increase pattern density"</em>.</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </aside>

      <PhotopeaModal
        open={photopea.open}
        onClose={() => setPhotopea({ open: false })}
        layerName={photopea.layer}
        imageDataUrl={imageUrl || undefined}
        onSave={() => toast.success("Edits applied")}
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-muted-foreground uppercase tracking-wider">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function PrimaryButton({ children, onClick, loading }: { children: React.ReactNode; onClick: () => void; loading?: boolean }) {
  return (
    <button onClick={onClick} disabled={loading}
      className="w-full bg-gradient-gold text-primary-foreground font-semibold py-3 rounded-lg shadow-gold hover:brightness-110 transition disabled:opacity-60 flex items-center justify-center gap-2">
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>{children} <ArrowRight className="w-4 h-4" /></>}
    </button>
  );
}

function Slider({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-muted-foreground uppercase tracking-wider">{label}</span>
        <span className="text-xs font-mono gold-text">{value}</span>
      </div>
      <input type="range" defaultValue={value} max={max} className="w-full accent-primary h-1 bg-surface-elevated rounded-lg cursor-pointer" />
    </div>
  );
}
