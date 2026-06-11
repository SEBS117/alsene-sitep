import { useCallback, useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import toast from "react-hot-toast";
import client from "../api/client";
import { useAuth } from "../context/AuthContext.jsx";
import RiskBadge from "../components/RiskBadge.jsx";
import ChatBot from "../components/ChatBot.jsx";
import { STATUS_LABELS, STATUS_STYLES } from "../components/AppointmentCard.jsx";

const LEVEL_TEXT = {
  RED: { msg: "Tu estado requiere atención inmediata", bg: "bg-triage-redbg", text: "text-triage-red" },
  YELLOW: { msg: "Tu estado requiere seguimiento", bg: "bg-triage-yellowbg", text: "text-yellow-700" },
  GREEN: { msg: "Tu estado es estable, ¡sigue así!", bg: "bg-triage-greenbg", text: "text-triage-green" },
};

function PortalShell({ children }) {
  const { logout } = useAuth();
  const tabs = [
    { to: "/portal", label: "Inicio", icon: "🏠", end: true },
    { to: "/portal/vitals", label: "Vitales", icon: "❤️" },
    { to: "/portal/citas", label: "Citas", icon: "📅" },
    { to: "/portal/chat", label: "Chat", icon: "💬" },
  ];
  return (
    <div className="min-h-screen bg-neutral-100 flex justify-center">
      <div className="w-full max-w-[390px] bg-neutral-100 min-h-screen flex flex-col relative">
        <header className="bg-brand-dark text-white px-5 py-4 flex items-center justify-between">
          <div className="font-extrabold text-sm">
            ALSENE <span className="text-brand-secondary">×</span> SITEP
          </div>
          <button onClick={logout} className="text-xs text-white/60 underline">
            Salir
          </button>
        </header>

        <div className="flex-1 p-4 pb-24">{children}</div>

        <nav className="fixed bottom-0 w-full max-w-[390px] bg-white border-t border-neutral-200 flex">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex-1 py-2.5 flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
                  isActive ? "text-brand-primary" : "text-neutral-500"
                }`
              }
            >
              <span className="text-lg">{t.icon}</span>
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

function usePatientData() {
  const { user } = useAuth();
  const [patient, setPatient] = useState(null);
  const [appointments, setAppointments] = useState([]);

  const load = useCallback(async () => {
    if (!user?.folio) return;
    try {
      const { data: p } = await client.get(`/api/patients/by-folio/${user.folio}`);
      setPatient(p);
      const { data: appts } = await client.get("/api/appointments", {
        params: { patient_id: p.id },
      });
      setAppointments(appts);
    } catch {
      toast.error("No se pudieron cargar tus datos");
    }
  }, [user?.folio]);

  useEffect(() => {
    load();
  }, [load]);

  return { patient, appointments, reload: load };
}

function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { patient, appointments } = usePatientData();

  const urgent = appointments.find(
    (a) => a.priority === "URGENT" && ["PENDING", "CONFIRMED"].includes(a.status)
  );
  const level = LEVEL_TEXT[patient?.risk_level] || LEVEL_TEXT.GREEN;

  return (
    <div className="space-y-4">
      <div>
        <div className="text-xl font-extrabold">
          Hola, {user?.full_name?.split(" ")[0]} 👋
        </div>
        <div className="text-xs text-neutral-500">{user?.folio}</div>
      </div>

      {patient && (
        <div className={`rounded-2xl p-5 ${level.bg}`}>
          <div className={`text-sm font-bold ${level.text}`}>{level.msg}</div>
          <div className="mt-2">
            <RiskBadge score={patient.risk_score} level={patient.risk_level} />
          </div>
        </div>
      )}

      {urgent && <UrgentAlert appointment={urgent} />}

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => navigate("/portal/vitals")}
          className="bg-white rounded-2xl shadow-card p-5 text-left hover:shadow-card-hover transition"
        >
          <div className="text-2xl mb-2">❤️</div>
          <div className="font-bold text-sm">Registrar Vitales</div>
          <div className="text-xs text-neutral-500 mt-1">TA, glucosa y pulso de hoy</div>
        </button>
        <button
          onClick={() => navigate("/portal/citas")}
          className="bg-white rounded-2xl shadow-card p-5 text-left hover:shadow-card-hover transition"
        >
          <div className="text-2xl mb-2">📅</div>
          <div className="font-bold text-sm">Mis Citas</div>
          <div className="text-xs text-neutral-500 mt-1">
            {appointments.filter((a) => ["PENDING", "CONFIRMED"].includes(a.status)).length}{" "}
            activas
          </div>
        </button>
      </div>

      <button
        onClick={() => navigate("/portal/chat")}
        className="w-full bg-brand-primary text-white rounded-2xl p-4 font-bold text-sm shadow-card hover:bg-brand-primary/90 transition"
      >
        💬 Hablar con el asistente ALSENE
      </button>
    </div>
  );
}

function UrgentAlert({ appointment, onRespond }) {
  const respond = async (status) => {
    try {
      await client.put(`/api/appointments/${appointment.id}`, { status });
      toast.success(
        status === "CONFIRMED" ? "Cita confirmada ✅" : "Avisamos a tu equipo de salud"
      );
      onRespond?.();
    } catch {
      toast.error("No se pudo actualizar la cita");
    }
  };

  return (
    <div className="bg-triage-redbg border-2 border-triage-red rounded-2xl p-4 space-y-2">
      <div className="text-triage-red font-extrabold text-sm">
        🚨 Cita urgente agendada automáticamente
      </div>
      <div className="text-xs text-neutral-700">
        El sistema SITEP detectó un riesgo elevado y agendó una cita prioritaria:
      </div>
      <div className="bg-white rounded-xl p-3 text-xs">
        <div className="font-bold">{appointment.specialty}</div>
        <div className="text-neutral-700 capitalize">
          {format(new Date(appointment.scheduled_date), "EEEE d 'de' MMMM · HH:mm", {
            locale: es,
          })}
        </div>
        {appointment.doctor_name && (
          <div className="text-neutral-500 mt-0.5">{appointment.doctor_name}</div>
        )}
      </div>
      {appointment.status === "PENDING" && (
        <div className="flex gap-2">
          <button
            onClick={() => respond("CONFIRMED")}
            className="flex-1 py-2 bg-triage-red text-white text-xs font-bold rounded-lg"
          >
            Confirmar
          </button>
          <button
            onClick={() => respond("CANCELLED")}
            className="flex-1 py-2 border border-triage-red text-triage-red text-xs font-bold rounded-lg"
          >
            No puedo
          </button>
        </div>
      )}
    </div>
  );
}

function VitalsInput() {
  const navigate = useNavigate();
  const { patient, reload } = usePatientData();
  const [form, setForm] = useState({ ta_systolic: "", ta_diastolic: "", glucose: "", pulse: "" });
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!patient) return;
    setSaving(true);
    try {
      const { data } = await client.post(`/api/patients/${patient.id}/vitals`, {
        ta_systolic: Number(form.ta_systolic),
        ta_diastolic: Number(form.ta_diastolic),
        glucose: Number(form.glucose),
        pulse: Number(form.pulse),
        temperature: 36.5,
        recorded_by: "patient",
      });
      setResult(data);
      reload();
      if (data.alert) {
        toast(data.alert.message, { icon: "🚨", duration: 8000 });
      } else {
        toast.success("Lectura registrada");
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || "Error al registrar");
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    { key: "ta_systolic", label: "Presión (número de arriba)", placeholder: "120" },
    { key: "ta_diastolic", label: "Presión (número de abajo)", placeholder: "80" },
    { key: "glucose", label: "Glucosa (mg/dL)", placeholder: "95" },
    { key: "pulse", label: "Pulso (lpm)", placeholder: "70" },
  ];

  const level = result ? LEVEL_TEXT[result.risk.level] : null;

  return (
    <div className="space-y-4">
      <div className="text-lg font-extrabold">Registrar signos vitales</div>

      {result ? (
        <div className="space-y-4">
          <div className={`rounded-2xl p-5 text-center ${level.bg}`}>
            <div className="text-xs font-semibold text-neutral-700">Nuevo índice de riesgo</div>
            <div className={`text-5xl font-extrabold my-2 ${level.text}`}>
              {result.risk.score.toFixed(2)}
            </div>
            <div className={`text-sm font-bold ${level.text}`}>{level.msg}</div>
          </div>
          {result.alert?.appointment && (
            <UrgentAlert appointment={result.alert.appointment} onRespond={() => navigate("/portal")} />
          )}
          <button
            onClick={() => {
              setResult(null);
              setForm({ ta_systolic: "", ta_diastolic: "", glucose: "", pulse: "" });
            }}
            className="w-full py-3 bg-brand-primary text-white text-sm font-bold rounded-xl"
          >
            Registrar otra lectura
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          {fields.map((f) => (
            <label key={f.key} className="block bg-white rounded-2xl shadow-card p-4">
              <span className="text-xs font-bold text-neutral-700">{f.label}</span>
              <input
                type="number"
                required
                inputMode="numeric"
                placeholder={f.placeholder}
                value={form[f.key]}
                onChange={setField(f.key)}
                className="mt-1 w-full text-3xl font-extrabold focus:outline-none placeholder:text-neutral-200"
              />
            </label>
          ))}
          <button
            type="submit"
            disabled={saving || !patient}
            className="w-full py-3.5 bg-brand-secondary text-white text-sm font-bold rounded-xl disabled:opacity-60"
          >
            {saving ? "Enviando…" : "Enviar lectura"}
          </button>
        </form>
      )}
    </div>
  );
}

function MyAppointments() {
  const { appointments, reload } = usePatientData();

  return (
    <div className="space-y-3">
      <div className="text-lg font-extrabold">Mis citas</div>
      {appointments.length === 0 && (
        <div className="bg-white rounded-2xl shadow-card p-5 text-sm text-neutral-500 text-center">
          No tienes citas registradas
        </div>
      )}
      {appointments.map((a) =>
        a.priority === "URGENT" && ["PENDING"].includes(a.status) ? (
          <UrgentAlert key={a.id} appointment={a} onRespond={reload} />
        ) : (
          <div key={a.id} className="bg-white rounded-2xl shadow-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-sm">{a.specialty}</div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_STYLES[a.status]}`}>
                {STATUS_LABELS[a.status]}
              </span>
            </div>
            <div className="text-xs text-neutral-700 capitalize mt-1">
              {format(new Date(a.scheduled_date), "EEEE d 'de' MMMM · HH:mm", { locale: es })}
            </div>
            {a.doctor_name && (
              <div className="text-xs text-neutral-500 mt-0.5">{a.doctor_name}</div>
            )}
          </div>
        )
      )}
    </div>
  );
}

export default function PatientPortal() {
  return (
    <PortalShell>
      <Routes>
        <Route index element={<Home />} />
        <Route path="vitals" element={<VitalsInput />} />
        <Route path="citas" element={<MyAppointments />} />
        <Route path="chat" element={<ChatBot />} />
        <Route path="*" element={<Navigate to="/portal" replace />} />
      </Routes>
    </PortalShell>
  );
}
