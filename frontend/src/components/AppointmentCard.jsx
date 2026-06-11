import { format } from "date-fns";
import { es } from "date-fns/locale";

export const STATUS_STYLES = {
  PENDING: "bg-triage-yellowbg text-yellow-700",
  CONFIRMED: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-triage-greenbg text-triage-green",
  CANCELLED: "bg-neutral-200 text-neutral-500",
};

export const STATUS_LABELS = {
  PENDING: "Pendiente",
  CONFIRMED: "Confirmada",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
};

export default function AppointmentCard({ appointment, onStatusChange, onCancel }) {
  const a = appointment;
  const isSitep = a.source === "SITEP_AUTO";

  return (
    <div className="bg-white rounded-xl shadow-card p-4 flex flex-wrap items-center gap-3">
      <span
        className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide ${
          isSitep ? "bg-triage-red text-white" : "bg-brand-primary text-white"
        }`}
      >
        {isSitep ? "SITEP" : "VitaIA"}
      </span>

      {a.priority === "URGENT" && (
        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-triage-redbg text-triage-red">
          URGENTE
        </span>
      )}

      <div className="flex-1 min-w-[180px]">
        <div className="font-semibold text-sm">{a.patient_name || `Paciente #${a.patient_id}`}</div>
        <div className="text-xs text-neutral-500">
          {a.doctor_name || `Dr. #${a.doctor_id}`} · {a.specialty}
        </div>
        {a.reason && <div className="text-xs text-neutral-700 mt-1">{a.reason}</div>}
      </div>

      <div className="text-sm font-semibold capitalize">
        {format(new Date(a.scheduled_date), "EEE dd/MM · HH:mm", { locale: es })}
      </div>

      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLES[a.status]}`}>
        {STATUS_LABELS[a.status] || a.status}
      </span>

      {onStatusChange && a.status === "PENDING" && (
        <button
          onClick={() => onStatusChange(a, "CONFIRMED")}
          className="text-xs font-semibold text-brand-primary hover:underline"
        >
          Confirmar
        </button>
      )}
      {onStatusChange && a.status === "CONFIRMED" && (
        <button
          onClick={() => onStatusChange(a, "COMPLETED")}
          className="text-xs font-semibold text-triage-green hover:underline"
        >
          Completar
        </button>
      )}
      {onCancel && !["CANCELLED", "COMPLETED"].includes(a.status) && (
        <button
          onClick={() => onCancel(a)}
          className="text-xs font-semibold text-triage-red hover:underline"
        >
          Cancelar
        </button>
      )}
    </div>
  );
}
