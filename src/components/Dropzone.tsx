import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileImage } from "lucide-react";

interface Props {
  onFile: (file: File, dataUrl: string) => void;
  accept?: string[];
  hint?: string;
}

export function Dropzone({ onFile, accept = ["image/*"], hint = "JPG, PNG, TIFF up to 100MB" }: Props) {
  const onDrop = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => onFile(f, reader.result as string);
    reader.readAsDataURL(f);
  }, [onFile]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".tiff", ".tif", ".webp"] },
    multiple: false,
    maxSize: 100 * 1024 * 1024,
  });

  return (
    <div
      {...getRootProps()}
      className={`relative rounded-2xl border-2 border-dashed transition-all cursor-pointer p-16 text-center ${
        isDragActive
          ? "border-primary bg-gradient-gold-soft scale-[1.01]"
          : "border-primary/30 hover:border-primary/60 hover:bg-surface-elevated/40 animate-pulse-gold"
      }`}
    >
      <input {...getInputProps()} />
      <div className="flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-gold-soft border border-primary/20 flex items-center justify-center">
          {isDragActive ? <FileImage className="w-8 h-8 text-primary" /> : <Upload className="w-8 h-8 text-primary" />}
        </div>
        <div>
          <p className="text-lg font-display font-semibold mb-1">
            {isDragActive ? "Drop to upload" : "Drop your textile design here"}
          </p>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
      </div>
    </div>
  );
}
