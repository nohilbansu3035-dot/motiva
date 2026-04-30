import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  onSave?: (dataUrl: string) => void;
  imageDataUrl?: string;
  layerName?: string;
}

/**
 * Photopea iframe modal. Sends image in via postMessage, listens for save events.
 * Photopea API docs: https://www.photopea.com/api/
 */
export function PhotopeaModal({ open, onClose, onSave, imageDataUrl, layerName }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MessageEvent) => {
      if (e.origin !== "https://www.photopea.com") return;
      const data = e.data;
      // Photopea sends "done" after script execution, or ArrayBuffer for export
      if (data instanceof ArrayBuffer) {
        const blob = new Blob([data], { type: "image/png" });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") onSave?.(reader.result);
        };
        reader.readAsDataURL(blob);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [open, onSave]);

  const handleLoad = () => {
    if (!imageDataUrl || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      `app.open("${imageDataUrl}", null, true);`,
      "*"
    );
  };

  const requestSave = () => {
    iframeRef.current?.contentWindow?.postMessage(
      `app.activeDocument.saveToOE("png");`,
      "*"
    );
    setTimeout(onClose, 400);
  };

  // Build Photopea config — show export panel
  const config = encodeURIComponent(JSON.stringify({
    files: imageDataUrl ? [imageDataUrl] : [],
    environment: { theme: "dark", customIO: { save: "app.activeDocument.saveToOE('png')" } },
  }));
  const src = `https://www.photopea.com/#${config}`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] bg-background/90 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.97 }} animate={{ scale: 1 }} exit={{ scale: 0.97 }}
            className="glass-card-glow w-[95vw] h-[90vh] flex flex-col overflow-hidden"
          >
            <header className="h-14 px-5 flex items-center justify-between border-b border-border flex-shrink-0">
              <div className="flex items-center gap-3">
                <h3 className="font-display font-semibold text-lg gold-text">Photopea Editor</h3>
                {layerName && (
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-elevated text-xs text-text-secondary border border-border">
                    {layerName}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-surface-elevated text-text-secondary transition">
                  Cancel
                </button>
                <button onClick={requestSave} className="px-4 py-2 text-sm rounded-lg bg-gradient-gold text-primary-foreground font-semibold shadow-gold hover:brightness-110 transition">
                  Save & Continue
                </button>
                <button onClick={onClose} className="p-2 rounded-lg hover:bg-surface-elevated text-text-secondary"><X className="w-4 h-4" /></button>
              </div>
            </header>
            <iframe
              ref={iframeRef}
              onLoad={handleLoad}
              src={src}
              title="Photopea"
              className="flex-1 w-full bg-black"
              allow="clipboard-read; clipboard-write"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
