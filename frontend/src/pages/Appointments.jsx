import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import toast from "react-hot-toast";
import client from "../api/client";
import Sidebar from "../components/Sidebar.jsx";
import TopBar from "../components/TopBar.jsx";
import AppointmentCard from "../components/AppointmentCard.jsx";

const FILTERS = [
  { key: "all", label: "Todas" },
  { key: "urgent", label: "Urgentes" },
  { key: "sitep", label: "SITEP" },
];

const EMPTY_FORM = {
  patient_id: "",
  doctor_id: "",
  date: format(new Date(), "yyyy-MM-dd"),
  time: "10:00",
  reason: "",
  amount: "450",
};

export default function Appointments() {
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await client.get("/api/appointments/today");
      setAppointments(data);
    } catch {
      toast.error("No se pudieron cargar las citas");
    }
  }, []);

  useEffect(() => {
    load();
    client.get("/api/patients").then(({ data }) => setPatients(data)).catch(() => {});
    client.get("/api/doctors").then(({ data }) => setDoctors(data)).catch(() => {});
  }, [load]);

  const filtered = appointments.filter((a) => {
    if (filter === "urgent") return a.priority === "URGENT";
    if (filter === "sitep") return a.source === "SITEP_AUTO";
    return true;
  });

  const changeStatus = async (appt, status) => {
    try {
      await client.put(`/api/appointments/${appt.id}`, { status });
      toast.success(`Cita actualizada a ${status}`);
      load();
    } catch {
      toast.error("No se pudo actualizar la cita");
    }
  };

  const cancel = async (appt) => {
    try {
      await client.delete(`/api/appointments/${appt.id}`);
      toast.success("Cita cancelada");
      load();
    } catch {
      toast.error("No se pudo cancelar la cita");
    }
  };

  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const doctor = doctors.find((d) => d.id === Number(form.doctor_id));
      await client.post("/api/appointments", {
        patient_id: Number(form.patient_id),
        doctor_id: Number(form.doctor_id),
        scheduled_date: `${form.date}T${form.time}:00`,
        specialty: doctor?.specialty,
        reason: form.reason || "Consulta general",
        amount: Number(form.amount) || 0,
        source: "ALSENE",
        priority: "NORMAL",
      });
      toast.success("Cita creada correctamente");
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo crear la cita");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Sidebar />
      <TopBar title="Agenda del día" />

      <main className="ml-[220px] pt-16 p-6 space-y-5">
        <div className="flex items-center gap-3 mt-4 flex-wrap">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition ${
                filter === f.key
                  ? "bg-brand-primary text-white"
                  : "bg-white text-neutral-700 shadow-card hover:shadow-card-hover"
              }`}
            >
              {f.label}
            </button>
          ))}
          <div className="flex-1" />
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-brand-secondary text-white text-sm font-bold rounded-lg hover:bg-brand-secondary/90"
          >
            + Nueva Cita
          </button>
        </div>

        <div className="space-y-3">
          {filtered.length === 0 && (
            <div className="bg-white rounded-xl shadow-card p-8 text-center text-sm text-neutral-500">
              No hay citas para este filtro
            </div>
          )}
          {filtered.map((a) => (
            <AppointmentCard
              key={a.id}
              appointment={a}
              onStatusChange={changeStatus}
              onCancel={cancel}
            />
          ))}
        </div>
      </main>

      {/* Modal Nueva Cita */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
          <form
            onSubmit={submit}
            className="bg-white rounded-2xl shadow-card-hover p-6 w-full max-w-md space-y-4"
          >
            <div className="font-bold">Nueva cita</div>

            <label className="block text-xs font-semibold text-neutral-700">
              Paciente
              <select required value={form.patient_id} onChange={setField("patient_id")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm">
                <option value="">Selecciona…</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.folio})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-neutral-700">
              Médico
              <select required value={form.doctor_id} onChange={setField("doctor_id")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm">
                <option value="">Selecciona…</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name} — {d.specialty}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-neutral-700">
                Fecha
                <input type="date" required value={form.date} onChange={setField("date")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" />
              </label>
              <label className="block text-xs font-semibold text-neutral-700">
                Hora
                <input type="time" required value={form.time} onChange={setField("time")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" />
              </label>
            </div>

            <label className="block text-xs font-semibold text-neutral-700">
              Motivo
              <input value={form.reason} onChange={setField("reason")} placeholder="Consulta general" className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" />
            </label>

            <label className="block text-xs font-semibold text-neutral-700">
              Costo (MXN)
              <input type="number" min="0" value={form.amount} onChange={setField("amount")} className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" />
            </label>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 py-2.5 border border-neutral-200 text-sm font-semibold rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 bg-brand-primary text-white text-sm font-bold rounded-lg disabled:opacity-60"
              >
                {saving ? "Creando…" : "Crear cita"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
