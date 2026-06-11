import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import toast from "react-hot-toast";
import client from "../api/client";
import Sidebar from "../components/Sidebar.jsx";
import TopBar from "../components/TopBar.jsx";
import RiskBadge from "../components/RiskBadge.jsx";
import VitalsChart from "../components/VitalsChart.jsx";
import AppointmentCard from "../components/AppointmentCard.jsx";

const EMPTY_FORM = {
  ta_systolic: "",
  ta_diastolic: "",
  glucose: "",
  pulse: "",
  temperature: "36.5",
  notes: "",
};

export default function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [vitals, setVitals] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, v, a] = await Promise.all([
        client.get(`/api/patients/${id}`),
        client.get(`/api/patients/${id}/vitals`),
        client.get(`/api/appointments`, { params: { patient_id: id } }),
      ]);
      setPatient(p.data);
      setVitals(v.data);
      setAppointments(a.data);
    } catch {
      toast.error("No se pudo cargar el paciente");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const submitVitals = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await client.post(`/api/patients/${id}/vitals`, {
        ta_systolic: Number(form.ta_systolic),
        ta_diastolic: Number(form.ta_diastolic),
        glucose: Number(form.glucose),
        pulse: Number(form.pulse),
        temperature: Number(form.temperature),
        notes: form.notes || null,
        recorded_by: "staff",
      });
      toast.success(
        `Lectura registrada. Nuevo P(R)=${data.risk.score} (${data.risk.level})`
      );
      if (data.alert) {
        toast(data.alert.message, { icon: "🚨", duration: 8000 });
      }
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Error al registrar la lectura");
    } finally {
      setSaving(false);
    }
  };

  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (!patient) {
    return (
      <div className="min-h-screen">
        <Sidebar />
        <TopBar title="Detalle de Paciente" />
        <main className="ml-[220px] pt-24 px-6 text-sm text-neutral-500">Cargando…</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Sidebar />
      <TopBar title={`Paciente · ${patient.full_name}`} />

      <main className="ml-[220px] pt-16 p-6 space-y-6">
        <button
          onClick={() => navigate("/dashboard")}
          className="mt-4 text-sm font-semibold text-brand-primary hover:underline"
        >
          ← Volver al dashboard
        </button>

        {/* Encabezado */}
        <div className="bg-white rounded-xl shadow-card p-5 flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[220px]">
            <div className="text-lg font-bold">{patient.full_name}</div>
            <div className="text-sm text-neutral-500">
              {patient.folio} · {patient.age} años ·{" "}
              {patient.gender === "F" ? "Femenino" : "Masculino"}
            </div>
            <div className="text-sm text-neutral-700 mt-1">{patient.diagnosis}</div>
          </div>
          <RiskBadge score={patient.risk_score} level={patient.risk_level} />
          <div className="text-xs text-neutral-500">
            Alta:{" "}
            {patient.discharge_date
              ? format(new Date(patient.discharge_date), "dd 'de' MMMM yyyy", { locale: es })
              : "—"}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Historial + gráfica */}
          <div className="xl:col-span-2 space-y-6">
            <div className="bg-white rounded-xl shadow-card p-5">
              <div className="font-bold text-sm mb-3">
                Evolución de signos vitales (últimas {vitals.length} lecturas)
              </div>
              <VitalsChart vitals={vitals} height={280} />
            </div>

            <div className="bg-white rounded-xl shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-neutral-200 font-bold text-sm">
                Historial de lecturas
              </div>
              <div className="max-h-[320px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white">
                    <tr className="text-left text-xs text-neutral-500 border-b border-neutral-200">
                      <th className="px-5 py-2.5">Fecha</th>
                      <th className="px-3 py-2.5">TA</th>
                      <th className="px-3 py-2.5">Glucosa</th>
                      <th className="px-3 py-2.5">Pulso</th>
                      <th className="px-3 py-2.5">Temp</th>
                      <th className="px-3 py-2.5">Registró</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...vitals].reverse().map((v, i) => (
                      <tr
                        key={v.id}
                        className={`border-b border-neutral-100 ${i % 2 ? "bg-neutral-100/50" : ""}`}
                      >
                        <td className="px-5 py-2.5 text-xs">
                          {format(new Date(v.recorded_at), "dd/MM/yyyy HH:mm")}
                        </td>
                        <td className="px-3 py-2.5 font-semibold">
                          {v.ta_systolic}/{v.ta_diastolic}
                        </td>
                        <td className="px-3 py-2.5">{v.glucose} mg/dL</td>
                        <td className="px-3 py-2.5">{v.pulse} lpm</td>
                        <td className="px-3 py-2.5">{v.temperature}°C</td>
                        <td className="px-3 py-2.5 text-xs text-neutral-500">
                          {v.recorded_by === "patient" ? "Paciente" : "Staff"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Formulario + citas */}
          <div className="space-y-6">
            <form onSubmit={submitVitals} className="bg-white rounded-xl shadow-card p-5 space-y-3">
              <div className="font-bold text-sm">Registrar nueva lectura</div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-neutral-700">
                  TA Sistólica
                  <input type="number" required min="60" max="260" value={form.ta_systolic} onChange={setField("ta_systolic")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40" />
                </label>
                <label className="text-xs font-semibold text-neutral-700">
                  TA Diastólica
                  <input type="number" required min="30" max="160" value={form.ta_diastolic} onChange={setField("ta_diastolic")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40" />
                </label>
                <label className="text-xs font-semibold text-neutral-700">
                  Glucosa (mg/dL)
                  <input type="number" required min="30" max="600" value={form.glucose} onChange={setField("glucose")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40" />
                </label>
                <label className="text-xs font-semibold text-neutral-700">
                  Pulso (lpm)
                  <input type="number" required min="20" max="220" value={form.pulse} onChange={setField("pulse")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40" />
                </label>
                <label className="text-xs font-semibold text-neutral-700">
                  Temperatura (°C)
                  <input type="number" step="0.1" required min="33" max="43" value={form.temperature} onChange={setField("temperature")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40" />
                </label>
                <label className="text-xs font-semibold text-neutral-700">
                  Notas
                  <input value={form.notes} onChange={setField("notes")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40" />
                </label>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-brand-primary text-white text-sm font-bold rounded-lg hover:bg-brand-primary/90 disabled:opacity-60"
              >
                {saving ? "Guardando…" : "Guardar y recalcular P(R)"}
              </button>
            </form>

            <div className="space-y-3">
              <div className="font-bold text-sm px-1">Citas del paciente</div>
              {appointments.length === 0 && (
                <div className="text-sm text-neutral-500 bg-white rounded-xl shadow-card p-4">
                  Sin citas registradas
                </div>
              )}
              {appointments.map((a) => (
                <AppointmentCard key={a.id} appointment={a} />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
