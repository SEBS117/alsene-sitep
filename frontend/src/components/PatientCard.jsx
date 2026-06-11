import RiskBadge from "./RiskBadge.jsx";

export default function PatientCard({ patient, onClick, selected }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left bg-white rounded-xl shadow-card hover:shadow-card-hover transition p-4 border ${
        selected ? "border-brand-primary" : "border-transparent"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold text-sm">{patient.full_name}</div>
          <div className="text-xs text-neutral-500 mt-0.5">
            {patient.folio} · {patient.age} años
          </div>
        </div>
        <RiskBadge score={patient.risk_score} level={patient.risk_level} showLabel={false} />
      </div>
      <div className="text-xs text-neutral-700 mt-2 line-clamp-1">{patient.diagnosis}</div>
    </button>
  );
}
