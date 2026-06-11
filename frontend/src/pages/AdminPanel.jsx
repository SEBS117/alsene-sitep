import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import toast from "react-hot-toast";
import client from "../api/client";
import Sidebar from "../components/Sidebar.jsx";
import TopBar from "../components/TopBar.jsx";
import { STATUS_LABELS, STATUS_STYLES } from "../components/AppointmentCard.jsx";

const BLOCK_COLORS = {
  URGENT: "bg-triage-redbg border-triage-red",
  NORMAL: "bg-blue-50 border-brand-primary",
  COMPLETED: "bg-triage-greenbg border-triage-green",
  CANCELLED: "bg-neutral-100 border-neutral-200 opacity-60",
};

export default function AdminPanel() {
  const [stats, setStats] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);

  const load = useCallback(async () => {
    try {
      const [s, a, d] = await Promise.all([
        client.get("/api/stats/overview"),
        client.get("/api/appointments/today"),
        client.get("/api/doctors"),
      ]);
      setStats(s.data);
      setAppointments(a.data);
      setDoctors(d.data);
    } catch {
      toast.error("No se pudo cargar el panel");
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);

  const pending = appointments.filter((a) => a.status === "PENDING").length;

  const statCards = [
    { label: "Citas Hoy", value: stats?.today_appointments ?? "—", color: "text-brand-primary" },
    { label: "Citas Pendientes", value: pending, color: "text-yellow-600" },
    {
      label: "Ingresos del Día",
      value: stats ? `$${stats.revenue_today.toFixed(2)}` : "—",
      color: "text-triage-green",
    },
    { label: "Médicos Activos", value: doctors.length, color: "text-brand-secondary" },
  ];

  const blockColor = (a) => {
    if (a.status === "COMPLETED") return BLOCK_COLORS.COMPLETED;
    if (a.status === "CANCELLED") return BLOCK_COLORS.CANCELLED;
    return BLOCK_COLORS[a.priority] || BLOCK_COLORS.NORMAL;
  };

  const queue = [...appointments]
    .filter((a) => !["CANCELLED", "COMPLETED"].includes(a.status))
    .sort((x, y) => {
      if (x.priority !== y.priority) return x.priority === "URGENT" ? -1 : 1;
      return new Date(x.scheduled_date) - new Date(y.scheduled_date);
    });

  const sorted = [...appointments].sort(
    (x, y) => new Date(x.scheduled_date) - new Date(y.scheduled_date)
  );

  return (
    <div className="min-h-screen">
      <Sidebar />
      <TopBar title="Panel de Administración de Citas" />

      <main className="ml-[220px] pt-16 p-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mt-4">
          {statCards.map((s) => (
            <div key={s.label} className="bg-white rounded-xl shadow-card p-5">
              <div className={`text-3xl font-extrabold ${s.color}`}>{s.value}</div>
              <div className="text-sm font-semibold mt-1">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Timeline del día */}
          <div className="bg-white rounded-xl shadow-card p-5">
            <div className="font-bold text-sm mb-4">Agenda del día</div>
            <div className="space-y-2">
              {sorted.length === 0 && (
                <div className="text-sm text-neutral-500">Sin citas hoy</div>
              )}
              {sorted.map((a) => (
                <div
                  key={a.id}
                  className={`border-l-4 rounded-lg px-3 py-2.5 ${blockColor(a)}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">
                      {format(new Date(a.scheduled_date), "HH:mm")}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_STYLES[a.status]}`}>
                      {STATUS_LABELS[a.status]}
                    </span>
                  </div>
                  <div className="text-xs font-semibold mt-1">{a.patient_name}</div>
                  <div className="text-[11px] text-neutral-500">
                    {a.doctor_name} · {a.specialty}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Médicos activos */}
          <div className="bg-white rounded-xl shadow-card p-5">
            <div className="font-bold text-sm mb-4">Médicos activos</div>
            <div className="space-y-3">
              {doctors.map((d) => {
                const count = appointments.filter(
                  (a) => a.doctor_id === d.id && a.status !== "CANCELLED"
                ).length;
                return (
                  <div key={d.id} className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-brand-primary/10 text-brand-primary text-sm font-bold flex items-center justify-center shrink-0">
                      {d.full_name.replace("Dra. ", "").replace("Dr. ", "")[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">{d.full_name}</div>
                      <div className="text-xs text-neutral-500">{d.specialty}</div>
                    </div>
                    <span className="px-2 py-1 bg-neutral-100 text-xs font-bold rounded-lg">
                      {count} cita{count !== 1 ? "s" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cola por urgencia */}
          <div className="bg-white rounded-xl shadow-card p-5">
            <div className="font-bold text-sm mb-4">Cola de citas (por urgencia)</div>
            <div className="space-y-2">
              {queue.length === 0 && (
                <div className="text-sm text-neutral-500">Cola vacía 🎉</div>
              )}
              {queue.map((a, i) => (
                <div
                  key={a.id}
                  className="flex items-center gap-3 bg-neutral-100 rounded-lg px-3 py-2.5"
                >
                  <span className="text-xs font-bold text-neutral-500 w-5">#{i + 1}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      a.source === "SITEP_AUTO"
                        ? "bg-triage-red text-white"
                        : "bg-brand-primary text-white"
                    }`}
                  >
                    {a.source === "SITEP_AUTO" ? "SITEP" : "VitaIA"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold truncate">{a.patient_name}</div>
                    <div className="text-[11px] text-neutral-500">
                      {format(new Date(a.scheduled_date), "HH:mm")} · {a.specialty}
                    </div>
                  </div>
                  {a.priority === "URGENT" && (
                    <span className="text-triage-red text-xs font-bold">⚠️</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
