const STYLES = {
  RED: { bg: "bg-triage-redbg", text: "text-triage-red", icon: "⚠️", label: "ALTO" },
  YELLOW: { bg: "bg-triage-yellowbg", text: "text-yellow-700", icon: "📊", label: "MODERADO" },
  GREEN: { bg: "bg-triage-greenbg", text: "text-triage-green", icon: "✓", label: "ESTABLE" },
};

export default function RiskBadge({ score, level, showLabel = true }) {
  const s = STYLES[level] || STYLES.GREEN;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}
    >
      <span>{s.icon}</span>
      <span>P(R) {Number(score).toFixed(2)}</span>
      {showLabel && <span>· {s.label}</span>}
    </span>
  );
}
