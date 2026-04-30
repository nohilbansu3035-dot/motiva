import { create } from "zustand";

export type ProjectMode = "flat-art" | "dress-to-design";

export interface ImageMeta {
  width: number;
  height: number;
  size: number;
  type: string;
  dpi?: number;
}

export interface Project {
  id: string;
  name: string;
  mode: ProjectMode;
  imageDataUrl?: string;
  meta?: ImageMeta;
  createdAt: number;
  status: "draft" | "processing" | "complete";
  thumbnail?: string;
}

interface ProjectState {
  current: Project | null;
  recent: Project[];
  setCurrent: (p: Project | null) => void;
  upsertRecent: (p: Project) => void;
}

const STORAGE = "textile_studio_recent";

const loadRecent = (): Project[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE) || "[]");
  } catch { return []; }
};

export const useProjectStore = create<ProjectState>((set, get) => ({
  current: null,
  recent: loadRecent(),
  setCurrent: (p) => set({ current: p }),
  upsertRecent: (p) => {
    const next = [p, ...get().recent.filter(x => x.id !== p.id)].slice(0, 6);
    localStorage.setItem(STORAGE, JSON.stringify(next.map(x => ({ ...x, imageDataUrl: undefined }))));
    set({ recent: next });
  },
}));
