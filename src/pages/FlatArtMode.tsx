import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Stepper, Step } from "@/components/Stepper";
import { Dropzone } from "@/components/Dropzone";
import { PhotopeaModal } from "@/components/PhotopeaModal";
import { Pencil, Loader2, CheckCircle2, Download, RefreshCw, Sparkles, ArrowRight, AlertCircle } from "lucide-react";
import { ReactCompareSlider, ReactCompareSliderImage } from "react-compare-slider";
import { useProjectStore } from "@/store/projectStore";
import { ChannelsPanel } from "@/components/ChannelsPanel";
import { toast } from "sonner";

const SPOT_COLORS = ["#3b3b3b", "#7a8a3a", "#5a6a28", "#2f3a14", "#0a0a0a", "#d4c44a", "#a8932a", "#7fa54a", "#4a6a28", "#9a6a3a", "#5a3a1a", "#000000"];

const STEPS: Step[] = [
  { key: "upload", title: "Upload" },
  { key: "analyze", title: "Layout Detection" },
  { key: "segment", title: "Segmentation" },
  { key: "restore", title: "Restoration" },
  { key: "trace", title: "Auto Tracing" },
  { key: "colors", title: "Color Separation" },
  { key: "export", title: "Export PSD" },
];

interface Meta { width: number; height: number; size: number; type: string; dpi: number; }

async function readImageMeta(file: File, dataUrl: string): Promise<Meta> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({
      width: img.naturalWidth, height: img.naturalHeight, size: file.size, type: file.type, dpi: 300,
    });
    img.src = dataUrl;
  });
}

export default function FlatArtMode() {
  const [step, setStep] = useState(0);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [layout, setLayout] = useState<"3-Part" | "2-Part">("3-Part");
  const [confidence] = useState(94);
  const [processing, setProcessing] = useState(false);
  const [photopea, setPhotopea] = useState<{ open: boolean; layer?: string }>({ open: false });
  const upsert = useProjectStore((s) => s.upsertRecent);

  useEffect(() => { document.title = "Flat Art Design — MOTIVA AI"; }, []);

  const handleFile = async (file: File, dataUrl: string) => {
    setImageUrl(dataUrl);
    const m = await readImageMeta(file, dataUrl);
    setMeta(m);
    upsert({
      id: crypto.randomUUID(),
      name: file.name, mode: "flat-art",
      meta: m, createdAt: Date.now(), status: "draft",
    });
  };

  const runProcess = (next: number, label: string) => {
    setProcessing(true);
    toast.loading(label, { id: "proc" });
    setTimeout(() => { setProcessing(false); setStep(next); toast.success("Done", { id: "proc" }); }, 1400);
  };

  return (
    <div className="flex h-[calc(100vh-4rem)]">
      {/* Sidebar */}
      <aside className="w-72 border-r border-border bg-background/50 backdrop-blur-xl p-5 flex-shrink-0 overflow-y-auto">
        <div className="mb-6">
          <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Mode</p>
          <h2 className="font-display font-semibold text-lg">Flat Art Design</h2>
        </div>
        <Stepper steps={STEPS} current={step} onSelect={(i) => i <= step && setStep(i)} />
      </aside>

      {/* Canvas */}
      <section className="flex-1 flex flex-col overflow-hidden">
        <div className={`flex-1 overflow-hidden flex items-center justify-center bg-black/40 relative ${step === 5 ? "p-0" : "p-8 overflow-auto"}`}>
          <div className="absolute inset-0 opacity-[0.04] pointer-events-none"
            style={{ backgroundImage: "linear-gradient(hsl(var(--primary)/.5) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)/.5) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
          <AnimatePresence mode="wait">
            {!imageUrl ? (
              <motion.div key="drop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full max-w-2xl">
                <Dropzone onFile={handleFile} />
              </motion.div>
            ) : step === 5 ? (
              <motion.div key="channels" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 flex items-stretch">
                <div className="flex-1 bg-[#0A0A0A] flex items-center justify-center bg-checker-canvas relative overflow-auto">
                  <img src={imageUrl} alt="design" className="max-w-full max-h-full object-contain" />
                </div>
                <div className="w-[300px] flex-shrink-0 h-full">
                  <ChannelsPanel imageUrl={imageUrl} />
                </div>
                <style>{`
                  .bg-checker-canvas {
                    background-image:
                      linear-gradient(45deg, #141414 25%, transparent 25%),
                      linear-gradient(-45deg, #141414 25%, transparent 25%),
                      linear-gradient(45deg, transparent 75%, #141414 75%),
                      linear-gradient(-45deg, transparent 75%, #141414 75%);
                    background-size: 16px 16px;
                    background-position: 0 0, 0 8px, 8px -8px, -8px 0;
                  }
                `}</style>
              </motion.div>
            ) : (
              <motion.div key="canvas" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="relative max-w-full max-h-full">
                <img src={imageUrl} alt="design" className="max-w-full max-h-[70vh] rounded-lg shadow-elevated border border-border" />
                {step >= 2 && (
                  <div className="absolute inset-0 rounded-lg pointer-events-none ring-2 ring-primary/40" />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Right panel */}
      <aside className="w-96 border-l border-border bg-background/50 backdrop-blur-xl p-6 overflow-y-auto flex-shrink-0">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            {step === 0 && (
              <>
                <h3 className="font-display text-xl font-semibold">Upload & Analyze</h3>
                <p className="text-sm text-text-secondary">Drop your flat textile artwork to begin. Higher resolution = better AI segmentation.</p>
                {meta && (
                  <div className="glass-card p-4 space-y-2 text-sm">
                    <Row label="Dimensions" value={`${meta.width} × ${meta.height} px`} />
                    <Row label="Size" value={`${(meta.width / meta.dpi).toFixed(1)}" × ${(meta.height / meta.dpi).toFixed(1)}"`} />
                    <Row label="DPI" value={`${meta.dpi}`} />
                    <Row label="File Size" value={`${(meta.size / 1024 / 1024).toFixed(2)} MB`} />
                    <Row label="Color Mode" value={<span className="px-2 py-0.5 rounded-full bg-gradient-gold-soft border border-primary/30 text-xs">RGB</span>} />
                  </div>
                )}
                {meta && (
                  <PrimaryButton onClick={() => runProcess(1, "Analyzing structure…")} loading={processing}>
                    Analyze Structure
                  </PrimaryButton>
                )}
              </>
            )}

            {step === 1 && (
              <>
                <h3 className="font-display text-xl font-semibold">Layout Detection</h3>
                <div className="glass-card-glow p-5 text-center">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Detected</p>
                  <p className="text-3xl font-display font-bold gold-text">{layout} Layout</p>
                  <div className="mt-4 inline-flex items-center gap-2">
                    <div className="w-12 h-12 rounded-full border-2 border-primary/30 flex items-center justify-center relative">
                      <div className="absolute inset-0 rounded-full border-2 border-primary border-r-transparent border-b-transparent" style={{ transform: `rotate(${confidence * 3.6}deg)` }} />
                      <span className="text-xs font-semibold">{confidence}%</span>
                    </div>
                    <span className="text-xs text-text-secondary">Confidence</span>
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Manual Override</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["3-Part", "2-Part"] as const).map((l) => (
                      <button key={l} onClick={() => setLayout(l)}
                        className={`px-3 py-2 rounded-lg border text-sm transition ${layout === l ? "border-primary bg-gradient-gold-soft" : "border-border hover:border-primary/40"}`}>
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <PrimaryButton onClick={() => runProcess(2, "Running AI segmentation…")} loading={processing}>
                  Confirm & Segment
                </PrimaryButton>
              </>
            )}

            {step === 2 && (
              <>
                <h3 className="font-display text-xl font-semibold">Segmentation Masks</h3>
                <p className="text-sm text-text-secondary">AI extracted the following layers. Review and edit any mask.</p>
                {(layout === "3-Part" ? ["Motif", "Figures", "Texture"] : ["Motif", "Texture"]).map((l) => (
                  <div key={l} className="glass-card p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-sm">{l} Mask</span>
                      <span className="text-xs text-success flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> 96% clean</span>
                    </div>
                    <div className="aspect-video rounded-md bg-gradient-to-br from-surface-elevated to-black border border-border mb-2" />
                    <button onClick={() => setPhotopea({ open: true, layer: `${l} mask` })}
                      className="w-full text-xs flex items-center justify-center gap-1.5 py-2 rounded-md border border-border hover:border-primary/40 hover:text-primary transition">
                      <Pencil className="w-3.5 h-3.5" /> Edit Mask in Photopea
                    </button>
                  </div>
                ))}
                <PrimaryButton onClick={() => setStep(3)}>Approve All Masks</PrimaryButton>
              </>
            )}

            {step === 3 && (
              <>
                <h3 className="font-display text-xl font-semibold">AI Restoration</h3>
                <div className="glass-card p-4 space-y-2 text-sm">
                  <Row label="Broken edges" value="14" />
                  <Row label="Cut motifs" value="3" />
                  <Row label="Symmetry axes" value="2" />
                </div>
                {imageUrl && (
                  <div className="rounded-lg overflow-hidden border border-border">
                    <ReactCompareSlider
                      itemOne={<ReactCompareSliderImage src={imageUrl} alt="before" />}
                      itemTwo={<ReactCompareSliderImage src={imageUrl} alt="after" style={{ filter: "saturate(1.2) contrast(1.1)" }} />}
                    />
                  </div>
                )}
                <button onClick={() => setPhotopea({ open: true, layer: "Restored layer" })}
                  className="w-full text-sm flex items-center justify-center gap-2 py-2.5 rounded-lg border border-border hover:border-primary/40 hover:text-primary transition">
                  <Pencil className="w-4 h-4" /> Manual Edit in Photopea
                </button>
                <PrimaryButton onClick={() => runProcess(4, "Restoring layers…")} loading={processing}>
                  Restore All & Continue
                </PrimaryButton>
              </>
            )}

            {step === 4 && (
              <>
                <h3 className="font-display text-xl font-semibold">Auto Tracing</h3>
                <p className="text-sm text-text-secondary">Convert raster to clean vector paths.</p>
                <Slider label="Threshold" value={128} max={255} />
                <Slider label="Smoothing" value={10} max={20} />
                <Slider label="Corner preservation" value={70} max={100} />
                <div className="glass-card p-3 text-sm grid grid-cols-3 gap-2 text-center">
                  <div><p className="text-xs text-muted-foreground">Paths</p><p className="font-mono font-semibold gold-text">142</p></div>
                  <div><p className="text-xs text-muted-foreground">Nodes</p><p className="font-mono font-semibold gold-text">3,408</p></div>
                  <div><p className="text-xs text-muted-foreground">Smooth</p><p className="font-mono font-semibold gold-text">94%</p></div>
                </div>
                <PrimaryButton onClick={() => runProcess(5, "Vectorizing…")} loading={processing}>
                  Run Auto Trace
                </PrimaryButton>
              </>
            )}

            {step === 5 && (
              <>
                <h3 className="font-display text-xl font-semibold">Color Separation</h3>
                <p className="text-sm text-text-secondary">
                  Photoshop-style channels view. Click any channel to inspect its greyscale separation.
                  Toggle the eye icon to show/hide channels in the composite RGB.
                </p>
                <div className="glass-card p-4 space-y-2 text-sm">
                  <Row label="Composite" value="RGB" />
                  <Row label="Primary channels" value="3 (R / G / B)" />
                  <Row label="Spot channels" value={`${SPOT_COLORS.length}`} />
                </div>
                <Slider label="Color similarity" value={20} max={100} />
                <PrimaryButton onClick={() => runProcess(6, "Generating color layers…")} loading={processing}>
                  Generate Color Layers
                </PrimaryButton>
              </>
            )}

            {step === 6 && (
              <>
                <h3 className="font-display text-xl font-semibold">Export PSD</h3>
                <div className="glass-card p-4 space-y-3">
                  {["Motif.psd", layout === "3-Part" ? "Figures.psd" : null, "Texture.psd", "Final_Composite.psd"]
                    .filter(Boolean).map((f) => (
                    <div key={f as string} className="flex items-center justify-between text-sm">
                      <span className="font-mono">{f}</span>
                      <button className="text-primary hover:underline text-xs flex items-center gap-1">
                        <Download className="w-3 h-3" /> Download
                      </button>
                    </div>
                  ))}
                </div>
                <div className="glass-card p-4 space-y-2 text-sm">
                  <Row label="Distortion check" value={<CheckCircle2 className="w-4 h-4 text-success inline" />} />
                  <Row label="Color fidelity" value="98.7%" />
                  <Row label="Edge accuracy" value="96.2%" />
                </div>
                <button className="w-full bg-gradient-gold text-primary-foreground font-semibold py-3 rounded-lg shadow-gold hover:brightness-110 flex items-center justify-center gap-2"
                  onClick={() => toast.success("Export simulated — connect your PSD backend for real files")}>
                  <Download className="w-4 h-4" /> Download All as ZIP
                </button>
                <button onClick={() => { setStep(0); setImageUrl(null); setMeta(null); }}
                  className="w-full text-sm py-2.5 rounded-lg border border-border hover:border-primary/40 hover:text-primary transition flex items-center justify-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5" /> Start New Project
                </button>
              </>
            )}

            <div className="glass-card p-3 flex items-start gap-2 text-xs">
              <Sparkles className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
              <p className="text-text-secondary">
                Use the AI Assistant (bottom-right) to refine: <em>"remove small dots from texture"</em>, <em>"merge motifs"</em>, etc.
              </p>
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
      <input type="range" defaultValue={value} max={max}
        className="w-full accent-primary h-1 bg-surface-elevated rounded-lg appearance-none cursor-pointer" />
    </div>
  );
}
