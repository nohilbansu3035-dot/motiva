import { useEffect } from "react";

export default function Settings() {
  useEffect(() => { document.title = "Settings — MOTIVA AI"; }, []);
  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <h1 className="text-3xl font-display font-bold mb-2">Settings</h1>
      <p className="text-text-secondary mb-8">Configure defaults for your textile workflow.</p>

      <div className="space-y-4">
        <Card title="Default DPI">
          <input type="number" defaultValue={300} className="bg-surface-elevated border border-border rounded-lg px-3 py-2 text-sm focus-gold w-32" />
        </Card>
        <Card title="PSD Color Profile">
          <select className="bg-surface-elevated border border-border rounded-lg px-3 py-2 text-sm focus-gold">
            <option>sRGB</option>
            <option>Adobe RGB</option>
            <option>CMYK</option>
          </select>
        </Card>
        <Card title="AI Confidence Threshold">
          <input type="range" defaultValue={70} max={100} className="w-48 accent-primary" />
        </Card>
        <Card title="Theme"><span className="text-sm text-text-secondary">Dark (locked)</span></Card>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass-card p-5 flex items-center justify-between">
      <span className="font-medium">{title}</span>
      {children}
    </div>
  );
}
