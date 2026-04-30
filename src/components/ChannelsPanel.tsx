import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Eye, EyeOff, Plus, Trash2, RefreshCw, Save, Download, Pencil,
  ChevronDown, Loader2, CheckCircle2, Bot, Menu,
} from "lucide-react";
import { toast } from "sonner";
import {
  detectColors, hexToRgb, loadImage, type DetectedColor,
} from "@/lib/colorAnalysis";

/* ---------------- Types ---------------- */

export type ChannelKind = "composite" | "rgb" | "spot";

export interface Channel {
  id: string;
  name: string;
  kind: ChannelKind;
  color: string;        // hex (white for composite, primary hex for rgb, detected hex for spot)
  rgbChannel?: "r" | "g" | "b";
  shortcut?: string;
  coverage?: number;
  pixelCount?: number;
  quality?: "good" | "warn" | "bad";
}

export type ViewMode = "grayscale" | "overlay" | "on-black" | "on-white";

interface Props {
  imageUrl: string;
  /** Called whenever the panel wants the host canvas to render a particular state. */
  onCanvasRender?: (canvas: HTMLCanvasElement) => void;
}

/* ---------------- Component ---------------- */

export function ChannelsPanel({ imageUrl }: Props) {
  // Analysis state
  const [analyzing, setAnalyzing] = useState(true);
  const [progressStep, setProgressStep] = useState(0);
  const [similarity, setSimilarity] = useState(20);
  const [detected, setDetected] = useState<DetectedColor[]>([]);

  // Tabs
  const [tab, setTab] = useState<"channels" | "layers" | "paths">("channels");

  // Channel state
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>(["composite"]);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [soloSnapshot, setSoloSnapshot] = useState<Record<string, boolean> | null>(null);

  // Renaming
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  // Context menu
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; channelId: string } | null>(null);

  // View mode
  const [viewMode, setViewMode] = useState<ViewMode>("grayscale");

  // Photopea modal trigger
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);

  /* ----- Run analysis ----- */
  const runAnalysis = useCallback(async () => {
    setAnalyzing(true);
    setProgressStep(0);
    // Visual delay for the step animation
    await new Promise((r) => setTimeout(r, 280)); setProgressStep(1);
    await new Promise((r) => setTimeout(r, 320)); setProgressStep(2);
    const colors = await detectColors(imageUrl, similarity, 12);
    setProgressStep(3);
    await new Promise((r) => setTimeout(r, 280));
    setDetected(colors);
    setProgressStep(4);
    await new Promise((r) => setTimeout(r, 220));
    setAnalyzing(false);
  }, [imageUrl, similarity]);

  useEffect(() => { runAnalysis(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [imageUrl]);

  /* ----- Build channel list whenever detection changes ----- */
  useEffect(() => {
    const base: Channel[] = [
      { id: "composite", name: "RGB",   kind: "composite", color: "#ffffff", shortcut: "Ctrl+2" },
      { id: "r",         name: "Red",   kind: "rgb", rgbChannel: "r", color: "#ff3b30", shortcut: "Ctrl+3" },
      { id: "g",         name: "Green", kind: "rgb", rgbChannel: "g", color: "#34c759", shortcut: "Ctrl+4" },
      { id: "b",         name: "Blue",  kind: "rgb", rgbChannel: "b", color: "#0a84ff", shortcut: "Ctrl+5" },
    ];
    const spots: Channel[] = detected.map((c, i) => ({
      id: `spot-${i}-${c.hex}`,
      name: c.name,
      kind: "spot",
      color: c.hex,
      coverage: c.coverage,
      pixelCount: c.pixelCount,
      shortcut: i < 8 ? `Ctrl+${6 + i}` : undefined,
      quality: qualityFor(c, detected),
    }));
    const next = [...base, ...spots];
    setChannels(next);
    setVisible((prev) => {
      const map: Record<string, boolean> = {};
      next.forEach((c) => { map[c.id] = prev[c.id] ?? true; });
      return map;
    });
    setSelectedIds(["composite"]);
  }, [detected]);

  const counts = useMemo(() => {
    const primary = channels.filter((c) => c.kind === "rgb").length;
    const spot = channels.filter((c) => c.kind === "spot").length;
    return { primary, spot, total: primary + spot };
  }, [channels]);

  /* ----- Selection ----- */
  const selectChannel = (id: string, e?: React.MouseEvent) => {
    if (e?.shiftKey || e?.ctrlKey || e?.metaKey) {
      setSelectedIds((prev) => prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]);
    } else {
      setSelectedIds([id]);
    }
  };

  /* ----- Visibility ----- */
  const toggleVisibility = (id: string, alt: boolean) => {
    if (alt) {
      // Solo
      if (soloSnapshot) {
        setVisible(soloSnapshot);
        setSoloSnapshot(null);
      } else {
        setSoloSnapshot(visible);
        const next: Record<string, boolean> = {};
        Object.keys(visible).forEach((k) => { next[k] = (k === id); });
        setVisible(next);
      }
    } else {
      setVisible((v) => ({ ...v, [id]: !v[id] }));
      if (soloSnapshot) setSoloSnapshot(null);
    }
  };

  /* ----- Rename ----- */
  const startRename = (id: string, current: string) => {
    setRenamingId(id);
    setRenameValue(current);
  };
  const commitRename = () => {
    if (!renamingId) return;
    const v = renameValue.trim().toUpperCase();
    if (v) {
      setChannels((cs) => cs.map((c) => c.id === renamingId ? { ...c, name: v } : c));
    }
    setRenamingId(null);
  };

  /* ----- Delete / Duplicate ----- */
  const deleteChannel = (id: string) => {
    const ch = channels.find((c) => c.id === id);
    if (!ch || ch.kind !== "spot") { toast.error("Only spot channels can be deleted"); return; }
    setChannels((cs) => cs.filter((c) => c.id !== id));
    setSelectedIds((s) => s.filter((x) => x !== id));
    toast.success(`Deleted "${ch.name}"`);
  };
  const duplicateChannel = (id: string) => {
    const ch = channels.find((c) => c.id === id);
    if (!ch || ch.kind !== "spot") return;
    const copy: Channel = { ...ch, id: `${ch.id}-copy-${Date.now()}`, name: `${ch.name} COPY` };
    setChannels((cs) => {
      const idx = cs.findIndex((c) => c.id === id);
      const next = [...cs];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setVisible((v) => ({ ...v, [copy.id]: true }));
  };

  /* ----- Keyboard shortcuts ----- */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (renamingId) return;
      if ((e.ctrlKey || e.metaKey) && e.key >= "2" && e.key <= "9") {
        e.preventDefault();
        const n = parseInt(e.key, 10);
        const idx = n - 2; // Ctrl+2 = composite (idx 0)
        const target = channels[idx];
        if (target) setSelectedIds([target.id]);
      } else if (e.key === "F2" && selectedIds.length === 1) {
        const c = channels.find((x) => x.id === selectedIds[0]);
        if (c && c.kind === "spot") startRename(c.id, c.name);
      } else if (e.key === "Delete" && selectedIds.length === 1) {
        deleteChannel(selectedIds[0]);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [channels, selectedIds, renamingId]);

  /* ----- Close context menu on outside click ----- */
  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [ctxMenu]);

  /* ----- Render ----- */
  return (
    <div
      className="flex flex-col h-full bg-[#1E1E1E] text-[#dcdcdc] border-l border-[#2D2D2D] select-none"
      style={{ fontFamily: "Inter, 'Segoe UI', system-ui, sans-serif", fontSize: 11 }}
    >
      {/* Header */}
      <div className="h-8 px-3 flex items-center justify-between border-b border-[#2D2D2D] bg-[#1A1A1A]">
        <span className="text-white font-bold uppercase tracking-[0.5px] text-[11px]">Channels</span>
        <div className="flex items-center gap-2">
          <button
            title="AI Assistant"
            onClick={() => toast.info("Use the global AI assistant (bottom-right) to modify channels")}
            className="text-[#D4AF37] hover:text-[#F0CC55] flex items-center gap-1 text-[10px]"
          >
            <Bot className="w-3.5 h-3.5" /> AI
          </button>
          <button title="Panel menu" className="text-[#999] hover:text-white">
            <Menu className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Similarity slider */}
      <div className="px-3 py-2 border-b border-[#2D2D2D] bg-[#1E1E1E]">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[9px] uppercase tracking-wider text-[#999]">Similarity</span>
          <span className="text-[10px] text-[#D4AF37] font-mono">{similarity}</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="range" min={5} max={50} value={similarity}
            onChange={(e) => setSimilarity(parseInt(e.target.value, 10))}
            className="flex-1 h-1 appearance-none bg-[#333] rounded accent-[#D4AF37] cursor-pointer"
            style={{ accentColor: "#D4AF37" }}
          />
          <button
            onClick={() => runAnalysis()}
            className="text-[9px] uppercase tracking-wider text-[#D4AF37] hover:text-white border border-[#444] hover:border-[#D4AF37] rounded px-1.5 py-0.5"
          >
            Re-analyze
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#2D2D2D] h-7">
        {(["channels", "layers", "paths"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 text-[10px] uppercase tracking-wider transition relative ${
              tab === t ? "bg-[#3A3A3A] text-white" : "bg-[#1E1E1E] text-[#999] hover:text-white"
            }`}
          >
            {tab === t && <span className="absolute top-0 left-0 right-0 h-[1px] bg-[#D4AF37]" />}
            {t}
          </button>
        ))}
      </div>

      {/* Stats */}
      <div className="px-2.5 py-1.5 bg-[#1A1A1A] border-b border-[#2D2D2D] text-[9px] text-[#888] tracking-wider">
        PRIMARY: {counts.primary} | SPOT: {counts.spot} | TOTAL: {counts.total}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto bg-[#1E1E1E]" onContextMenu={(e) => e.preventDefault()}>
        {analyzing && <AnalyzeOverlay step={progressStep} />}

        {!analyzing && tab === "channels" && (
          <ChannelList
            channels={channels}
            visible={visible}
            selectedIds={selectedIds}
            soloSnapshot={!!soloSnapshot}
            renamingId={renamingId}
            renameValue={renameValue}
            setRenameValue={setRenameValue}
            commitRename={commitRename}
            startRename={startRename}
            onSelect={selectChannel}
            onToggleVisibility={toggleVisibility}
            onContextMenu={(e, id) => {
              e.preventDefault();
              setCtxMenu({ x: e.clientX, y: e.clientY, channelId: id });
            }}
            onEdit={(c) => setEditingChannel(c)}
            imageUrl={imageUrl}
          />
        )}

        {!analyzing && tab === "layers" && (
          <LayersList channels={channels} visible={visible} onToggleVisibility={toggleVisibility} imageUrl={imageUrl} />
        )}

        {!analyzing && tab === "paths" && (
          <PathsList channels={channels} visible={visible} onToggleVisibility={toggleVisibility} />
        )}
      </div>

      {/* Bottom action bar */}
      <div className="h-10 bg-[#1A1A1A] border-t border-[#2D2D2D] flex items-center justify-around px-2">
        {[
          { icon: Plus,    label: "New",       onClick: () => {
            const id = `spot-manual-${Date.now()}`;
            setChannels((cs) => [...cs, { id, name: `SPOT ${cs.filter((c)=>c.kind==="spot").length + 1}`, kind: "spot", color: "#888888" }]);
            setVisible((v) => ({ ...v, [id]: true }));
            toast.success("Channel created");
          } },
          { icon: RefreshCw, label: "Re-Analyze", onClick: () => runAnalysis() },
          { icon: Trash2,    label: "Delete",     onClick: () => selectedIds.forEach(deleteChannel) },
          { icon: Save,      label: "Save",       onClick: () => toast.success("Channel configuration saved") },
          { icon: Download,  label: "Export PSD", onClick: () => toast.success("PSD export queued") },
        ].map(({ icon: Icon, label, onClick }) => (
          <button
            key={label}
            onClick={onClick}
            className="flex flex-col items-center gap-0.5 text-[#D4AF37] hover:text-white transition text-[9px] uppercase"
            title={label}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Canvas preview docked under panel for live channel inspection */}
      <div className="border-t border-[#2D2D2D] bg-[#0A0A0A] p-2">
        <div className="flex items-center justify-between mb-1.5 px-1">
          <p className="text-[9px] uppercase tracking-wider text-[#888]">Preview</p>
          <select
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value as ViewMode)}
            className="bg-[#1A1A1A] border border-[#333] text-[9px] uppercase text-[#dcdcdc] px-1.5 py-0.5 rounded"
          >
            <option value="grayscale">Grayscale</option>
            <option value="overlay">Color Overlay</option>
            <option value="on-black">Color on Black</option>
            <option value="on-white">Color on White</option>
          </select>
        </div>
        <div className="rounded border border-[#2D2D2D] bg-checker overflow-hidden flex items-center justify-center min-h-[140px]">
          <CanvasPreview
            imageUrl={imageUrl}
            channels={channels}
            visible={visible}
            selectedIds={selectedIds}
            viewMode={viewMode}
          />
        </div>
      </div>

      {/* Context menu */}
      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x} y={ctxMenu.y}
          channel={channels.find((c) => c.id === ctxMenu.channelId)!}
          onAction={(action) => {
            const id = ctxMenu.channelId;
            const ch = channels.find((c) => c.id === id);
            setCtxMenu(null);
            if (!ch) return;
            if (action === "duplicate") duplicateChannel(id);
            else if (action === "delete") deleteChannel(id);
            else if (action === "rename") startRename(id, ch.name);
            else if (action === "isolate") {
              setSoloSnapshot(visible);
              const next: Record<string, boolean> = {};
              Object.keys(visible).forEach((k) => { next[k] = (k === id); });
              setVisible(next);
            } else if (action === "properties") {
              toast.info(`${ch.name} — ${ch.color} • ${(ch.coverage ? (ch.coverage * 100).toFixed(2) + "%" : "—")} • ${ch.pixelCount ?? 0} px`);
            }
          }}
        />
      )}

      {editingChannel && (
        <ChannelEditModal channel={editingChannel} onClose={() => setEditingChannel(null)} />
      )}

      {/* Local checker pattern */}
      <style>{`
        .bg-checker {
          background-image:
            linear-gradient(45deg, #1a1a1a 25%, transparent 25%),
            linear-gradient(-45deg, #1a1a1a 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, #1a1a1a 75%),
            linear-gradient(-45deg, transparent 75%, #1a1a1a 75%);
          background-size: 12px 12px;
          background-position: 0 0, 0 6px, 6px -6px, -6px 0;
          background-color: #0d0d0d;
        }
      `}</style>
    </div>
  );
}

/* ---------------- Sub-components ---------------- */

function AnalyzeOverlay({ step }: { step: number }) {
  const steps = ["Scanning pixels...", "Clustering colors...", "Naming colors...", "Building channels..."];
  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center gap-2 text-[#D4AF37]">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="text-[11px] uppercase tracking-wider">Analyzing colors</span>
      </div>
      <ul className="space-y-1.5 pl-1">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2 text-[10px]">
            {i < step ? <CheckCircle2 className="w-3 h-3 text-[#D4AF37]" /> :
             i === step ? <Loader2 className="w-3 h-3 animate-spin text-[#D4AF37]" /> :
             <div className="w-3 h-3 rounded-full border border-[#444]" />}
            <span className={i <= step ? "text-white" : "text-[#666]"}>{s}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChannelList({
  channels, visible, selectedIds, soloSnapshot, renamingId, renameValue,
  setRenameValue, commitRename, startRename, onSelect, onToggleVisibility,
  onContextMenu, onEdit, imageUrl,
}: {
  channels: Channel[];
  visible: Record<string, boolean>;
  selectedIds: string[];
  soloSnapshot: boolean;
  renamingId: string | null;
  renameValue: string;
  setRenameValue: (v: string) => void;
  commitRename: () => void;
  startRename: (id: string, name: string) => void;
  onSelect: (id: string, e?: React.MouseEvent) => void;
  onToggleVisibility: (id: string, alt: boolean) => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
  onEdit: (c: Channel) => void;
  imageUrl: string;
}) {
  const composite = channels.find((c) => c.id === "composite");
  const primaries = channels.filter((c) => c.kind === "rgb");
  const spots = channels.filter((c) => c.kind === "spot");
  const anySpotHidden = spots.some((s) => !visible[s.id]);

  return (
    <div>
      {composite && (
        <Row
          channel={composite}
          height={30}
          dimEye={anySpotHidden}
          isSelected={selectedIds.includes(composite.id)}
          isVisible={visible[composite.id]}
          isSoloed={false}
          renaming={false} renameValue="" setRenameValue={() => {}} commitRename={() => {}}
          onSelect={onSelect}
          onToggleVisibility={onToggleVisibility}
          onContextMenu={onContextMenu}
          onStartRename={() => {}}
          onEdit={onEdit}
          imageUrl={imageUrl}
        />
      )}
      {primaries.map((c) => (
        <Row
          key={c.id} channel={c} height={24}
          isSelected={selectedIds.includes(c.id)}
          isVisible={visible[c.id]}
          isSoloed={false}
          renaming={false} renameValue="" setRenameValue={() => {}} commitRename={() => {}}
          onSelect={onSelect}
          onToggleVisibility={onToggleVisibility}
          onContextMenu={onContextMenu}
          onStartRename={() => {}}
          onEdit={onEdit}
          imageUrl={imageUrl}
        />
      ))}

      {/* Divider */}
      <div className="my-1 px-2 flex items-center gap-2">
        <div className="flex-1 h-px bg-[#333]" />
        <span className="text-[8px] uppercase tracking-[0.15em] text-[#666]">Spot Colors</span>
        <div className="flex-1 h-px bg-[#333]" />
      </div>

      {spots.map((c) => (
        <Row
          key={c.id} channel={c} height={24}
          isSelected={selectedIds.includes(c.id)}
          isVisible={visible[c.id]}
          isSoloed={soloSnapshot}
          renaming={renamingId === c.id}
          renameValue={renameValue}
          setRenameValue={setRenameValue}
          commitRename={commitRename}
          onSelect={onSelect}
          onToggleVisibility={onToggleVisibility}
          onContextMenu={onContextMenu}
          onStartRename={(id, name) => startRename(id, name)}
          onEdit={onEdit}
          imageUrl={imageUrl}
        />
      ))}

      {spots.length === 0 && (
        <div className="px-3 py-6 text-center text-[10px] text-[#666]">
          No spot channels detected.
        </div>
      )}
    </div>
  );
}

function Row({
  channel, height, dimEye = false, isSelected, isVisible, isSoloed,
  renaming, renameValue, setRenameValue, commitRename,
  onSelect, onToggleVisibility, onContextMenu, onStartRename, onEdit, imageUrl,
}: {
  channel: Channel; height: number; dimEye?: boolean;
  isSelected: boolean; isVisible: boolean; isSoloed: boolean;
  renaming: boolean; renameValue: string;
  setRenameValue: (v: string) => void; commitRename: () => void;
  onSelect: (id: string, e?: React.MouseEvent) => void;
  onToggleVisibility: (id: string, alt: boolean) => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
  onStartRename: (id: string, name: string) => void;
  onEdit: (c: Channel) => void;
  imageUrl: string;
}) {
  const [hover, setHover] = useState(false);
  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={(e) => onSelect(channel.id, e)}
      onDoubleClick={() => channel.kind === "spot" && onStartRename(channel.id, channel.name)}
      onContextMenu={(e) => onContextMenu(e, channel.id)}
      className={`group flex items-center gap-2 px-2 cursor-pointer relative ${
        isSelected ? "bg-[#2A2A2A]" : hover ? "bg-[#252525]" : "bg-[#1E1E1E]"
      }`}
      style={{ height }}
    >
      {isSelected && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#4A90D9]" />}
      <button
        onClick={(e) => { e.stopPropagation(); onToggleVisibility(channel.id, e.altKey); }}
        className="w-4 h-4 flex items-center justify-center relative"
        title="Click: toggle • Alt+Click: solo"
      >
        {isVisible ? (
          <Eye className={`w-3.5 h-3.5 ${dimEye ? "text-[#888]" : "text-[#D4AF37]"}`} />
        ) : (
          <EyeOff className="w-3.5 h-3.5 text-[#444]" />
        )}
        {isSoloed && isVisible && (
          <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
        )}
      </button>

      <ChannelThumb channel={channel} imageUrl={imageUrl} />

      {channel.quality && (
        <span
          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
            channel.quality === "good" ? "bg-[#34c759]" :
            channel.quality === "warn" ? "bg-[#ffcc00]" : "bg-[#ff3b30]"
          }`}
          title={`Quality: ${channel.quality}`}
        />
      )}

      {renaming ? (
        <input
          autoFocus
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value.toUpperCase())}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitRename();
            else if (e.key === "Escape") commitRename();
            e.stopPropagation();
          }}
          className="flex-1 bg-[#141414] text-white border border-[#D4AF37] rounded px-1 py-[1px] outline-none text-[11px]"
        />
      ) : (
        <span className="flex-1 truncate text-white text-[11px] font-medium">{channel.name}</span>
      )}

      {channel.kind === "spot" && hover && !renaming && (
        <button
          onClick={(e) => { e.stopPropagation(); onEdit(channel); }}
          className="text-[#999] hover:text-[#D4AF37]"
          title="Edit mask"
        >
          <Pencil className="w-3 h-3" />
        </button>
      )}

      {channel.shortcut && !renaming && (
        <span className="text-[#999] text-[10px] flex-shrink-0 tabular-nums">{channel.shortcut}</span>
      )}
    </div>
  );
}

function ChannelThumb({ channel, imageUrl }: { channel: Channel; imageUrl: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { drawChannelMask(ref.current, imageUrl, channel, 26, 18); }, [imageUrl, channel]);
  return (
    <canvas
      ref={ref} width={26} height={18}
      className="rounded-sm border border-[#0a0a0a] bg-black flex-shrink-0"
    />
  );
}

function ContextMenu({
  x, y, channel, onAction,
}: {
  x: number; y: number; channel: Channel;
  onAction: (action: "duplicate" | "delete" | "rename" | "isolate" | "properties") => void;
}) {
  const items = [
    { key: "duplicate" as const, label: "Duplicate Channel" },
    { key: "delete" as const,    label: "Delete Channel" },
    { key: "rename" as const,    label: "Rename Channel" },
    { key: "isolate" as const,   label: "Isolate Channel" },
    { key: "properties" as const, label: "Channel Properties" },
  ];
  return (
    <div
      className="fixed z-50 bg-[#1A1A1A] border border-[#333] rounded shadow-2xl py-1 text-[11px] text-white min-w-[180px]"
      style={{ top: y, left: x }}
    >
      <div className="px-3 py-1 text-[9px] uppercase tracking-wider text-[#666] border-b border-[#2D2D2D]">
        {channel.name}
      </div>
      {items.map((it) => (
        <button
          key={it.key}
          onClick={() => onAction(it.key)}
          disabled={channel.kind !== "spot" && (it.key === "delete" || it.key === "rename" || it.key === "duplicate")}
          className="w-full text-left px-3 py-1.5 hover:bg-[#2A2A2A] disabled:text-[#555] disabled:hover:bg-transparent"
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function LayersList({
  channels, visible, onToggleVisibility, imageUrl,
}: {
  channels: Channel[]; visible: Record<string, boolean>;
  onToggleVisibility: (id: string, alt: boolean) => void;
  imageUrl: string;
}) {
  // Layers shown bottom-up (GROUND at bottom)
  const layers = [...channels.filter((c) => c.kind === "spot")].reverse();
  return (
    <div>
      {layers.map((c) => (
        <div key={c.id} className="flex items-center gap-2 px-2 h-7 hover:bg-[#252525]">
          <button onClick={(e) => onToggleVisibility(c.id, e.altKey)} className="w-4 h-4">
            {visible[c.id] ? <Eye className="w-3.5 h-3.5 text-[#D4AF37]" /> : <EyeOff className="w-3.5 h-3.5 text-[#444]" />}
          </button>
          <ChannelThumb channel={c} imageUrl={imageUrl} />
          <span className="flex-1 truncate text-white text-[11px]">{c.name}</span>
          <select className="bg-[#141414] border border-[#333] text-[9px] text-[#dcdcdc] px-1 py-0.5 rounded">
            <option>Normal</option><option>Multiply</option><option>Screen</option><option>Overlay</option>
          </select>
          <span className="text-[10px] text-[#999] tabular-nums w-8 text-right">100%</span>
        </div>
      ))}
    </div>
  );
}

function PathsList({
  channels, visible, onToggleVisibility,
}: {
  channels: Channel[]; visible: Record<string, boolean>;
  onToggleVisibility: (id: string, alt: boolean) => void;
}) {
  const paths = channels.filter((c) => c.kind === "spot");
  return (
    <div>
      {paths.map((c, i) => (
        <div key={c.id} className="flex items-center gap-2 px-2 h-7 hover:bg-[#252525]">
          <button onClick={(e) => onToggleVisibility(c.id, e.altKey)} className="w-4 h-4">
            {visible[c.id] ? <Eye className="w-3.5 h-3.5 text-[#D4AF37]" /> : <EyeOff className="w-3.5 h-3.5 text-[#444]" />}
          </button>
          <span className="w-4 h-4 rounded-sm border border-[#333]" style={{ background: c.color }} />
          <span className="flex-1 text-white text-[11px] truncate">{c.name} Path</span>
          <span className="text-[10px] text-[#999]">{i < 8 ? `Ctrl+${6 + i}` : ""}</span>
        </div>
      ))}
    </div>
  );
}

function ChannelEditModal({ channel, onClose }: { channel: Channel; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center" onClick={onClose}>
      <div className="bg-[#1E1E1E] border border-[#333] rounded-lg p-6 w-[90vw] max-w-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white text-lg font-semibold">Edit Mask — {channel.name}</h3>
          <button onClick={onClose} className="text-[#999] hover:text-white">✕</button>
        </div>
        <div className="bg-black border border-[#2D2D2D] aspect-video rounded flex items-center justify-center text-[#666] text-sm">
          Photopea editor would mount here.
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-[#999] hover:text-white text-sm">Cancel</button>
          <button onClick={() => { toast.success("Mask saved"); onClose(); }} className="px-4 py-2 bg-[#D4AF37] text-black font-semibold rounded text-sm">
            Save & Continue
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Big canvas preview ---------------- */

function CanvasPreview({
  imageUrl, channels, visible, selectedIds, viewMode,
}: {
  imageUrl: string; channels: Channel[];
  visible: Record<string, boolean>; selectedIds: string[]; viewMode: ViewMode;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    drawCompositeOrChannel(ref.current, imageUrl, channels, visible, selectedIds, viewMode, 480);
  }, [imageUrl, channels, visible, selectedIds, viewMode]);
  return <canvas ref={ref} className="max-w-full h-auto block" />;
}

/* ---------------- Drawing helpers ---------------- */

function qualityFor(c: DetectedColor, _all: DetectedColor[]): "good" | "warn" | "bad" {
  if (c.coverage > 0.05) return "good";
  if (c.coverage > 0.01) return "warn";
  return "bad";
}

async function drawChannelMask(
  canvas: HTMLCanvasElement | null, url: string, ch: Channel, w: number, h: number,
) {
  if (!canvas) return;
  try {
    const img = await loadImage(url);
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);
    if (ch.kind === "composite") return;
    const data = ctx.getImageData(0, 0, w, h);
    const px = data.data;
    if (ch.kind === "rgb" && ch.rgbChannel) {
      const idx = ch.rgbChannel === "r" ? 0 : ch.rgbChannel === "g" ? 1 : 2;
      const tint = ch.rgbChannel === "r" ? [1, 0.4, 0.4] :
                   ch.rgbChannel === "g" ? [0.4, 1, 0.4] : [0.4, 0.4, 1];
      for (let i = 0; i < px.length; i += 4) {
        const v = px[i + idx];
        px[i] = v * tint[0]; px[i + 1] = v * tint[1]; px[i + 2] = v * tint[2]; px[i + 3] = 255;
      }
    } else if (ch.kind === "spot") {
      const [tr, tg, tb] = hexToRgb(ch.color);
      const tol = 38;
      for (let i = 0; i < px.length; i += 4) {
        const dr = px[i] - tr, dg = px[i + 1] - tg, db = px[i + 2] - tb;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        let v: number;
        if (dist <= tol) v = 255; else { const t = Math.min(1, (dist - tol) / 80); v = Math.round((1 - t) * 255); }
        px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255;
      }
    }
    ctx.putImageData(data, 0, 0);
  } catch { /* ignore */ }
}

async function drawCompositeOrChannel(
  canvas: HTMLCanvasElement | null,
  url: string,
  channels: Channel[],
  visible: Record<string, boolean>,
  selectedIds: string[],
  viewMode: ViewMode,
  targetW: number,
) {
  if (!canvas) return;
  try {
    const img = await loadImage(url);
    const W = targetW;
    const H = Math.max(1, Math.round(W / (img.width / img.height)));
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    ctx.drawImage(img, 0, 0, W, H);

    const selected = selectedIds.length === 1 ? channels.find((c) => c.id === selectedIds[0]) : null;
    const spots = channels.filter((c) => c.kind === "spot");

    // Single-channel selected → grayscale view (or color overlay variants)
    if (selected && selected.kind !== "composite") {
      const data = ctx.getImageData(0, 0, W, H);
      const px = data.data;
      if (selected.kind === "rgb" && selected.rgbChannel) {
        const idx = selected.rgbChannel === "r" ? 0 : selected.rgbChannel === "g" ? 1 : 2;
        for (let i = 0; i < px.length; i += 4) {
          const v = px[i + idx];
          px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255;
        }
      } else if (selected.kind === "spot") {
        const [tr, tg, tb] = hexToRgb(selected.color);
        const tol = 38;
        for (let i = 0; i < px.length; i += 4) {
          const dr = px[i] - tr, dg = px[i + 1] - tg, db = px[i + 2] - tb;
          const dist = Math.sqrt(dr * dr + dg * dg + db * db);
          const inside = dist <= tol;
          if (viewMode === "grayscale") {
            const v = inside ? 255 : Math.max(0, 255 - (dist - tol) * 3);
            px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255;
          } else if (viewMode === "overlay") {
            if (inside) { px[i] = tr; px[i + 1] = tg; px[i + 2] = tb; px[i + 3] = 255; }
            else { px[i] = px[i + 1] = px[i + 2] = 0; px[i + 3] = 0; }
          } else if (viewMode === "on-black") {
            if (inside) { px[i] = tr; px[i + 1] = tg; px[i + 2] = tb; }
            else { px[i] = px[i + 1] = px[i + 2] = 0; }
            px[i + 3] = 255;
          } else { // on-white
            if (inside) { px[i] = tr; px[i + 1] = tg; px[i + 2] = tb; }
            else { px[i] = px[i + 1] = px[i + 2] = 255; }
            px[i + 3] = 255;
          }
        }
      }
      ctx.putImageData(data, 0, 0);
      return;
    }

    // Composite — keep only pixels matching at least one visible spot, also apply RGB primary visibility
    const visibleSpots = spots.filter((c) => visible[c.id]);
    const anySpotHidden = spots.length > 0 && visibleSpots.length < spots.length;
    const data = ctx.getImageData(0, 0, W, H);
    const px = data.data;
    const spotRgb = visibleSpots.map((c) => hexToRgb(c.color));
    const tol = 38;
    for (let i = 0; i < px.length; i += 4) {
      if (anySpotHidden) {
        let belongs = false;
        for (const [tr, tg, tb] of spotRgb) {
          const dr = px[i] - tr, dg = px[i + 1] - tg, db = px[i + 2] - tb;
          if (dr * dr + dg * dg + db * db <= tol * tol) { belongs = true; break; }
        }
        if (!belongs) {
          const x = (i / 4) % W; const y = Math.floor((i / 4) / W);
          const c = ((x >> 3) + (y >> 3)) & 1 ? 26 : 18;
          px[i] = px[i + 1] = px[i + 2] = c; px[i + 3] = 255; continue;
        }
      }
      if (!visible.r) px[i] = 0;
      if (!visible.g) px[i + 1] = 0;
      if (!visible.b) px[i + 2] = 0;
    }
     ctx.putImageData(data, 0, 0);
   } catch { /* ignore */ }
 }
