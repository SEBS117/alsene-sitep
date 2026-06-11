import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import toast from "react-hot-toast";
import client from "../api/client";
import Sidebar from "../components/Sidebar.jsx";
import TopBar from "../components/TopBar.jsx";
import RiskBadge from "../components/RiskBadge.jsx";
import VitalsChart from "../components/VitalsChart.jsx";

const KPI_DEFS = [
  { key: "total_patients", label: "Pacientes Activos", sub: "en telemonitoreo", border: "border-brand-primary", color: "text-brand-primary" },
  { key: "red_count", label: "Alertas Críticas", sub: "P(R) ≥ 0.70 — intervenir", border: "border-triage-red", color: "text-triage-red" },
  { key: "yellow_count", label: "Riesgo Moderado", sub: "0.35 ≤ P(R) < 0.70", border: "border-triage-yellow", color: "text-yellow-600" },
  { key: "green_count", label: "Estado Estable", sub: "P(R) < 0.35", border: "border-triage-green", color: "text-triage-green" },
];

const EMPTY_NEW_PATIENT = {
  full_name: "",
  age: "",
  gender: "",
  phone: "",
  email: "",
  diagnosis: "",
  folio: "",
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [summary, setSummary] = useState(null);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [newPatient, setNewPatient] = useState(EMPTY_NEW_PATIENT);
  const [newPatientError, setNewPatientError] = useState("");
  const [creatingPatient, setCreatingPatient] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, p] = await Promise.all([
        client.get("/api/stats/overview"),
        client.get("/api/patients"),
      ]);
      setStats(s.data);
      setPatients(p.data);
      setSelectedId((prev) => prev ?? p.data[0]?.id ?? null);
    } catch {
      toast.error("No se pudo cargar el dashboard");
    }
  }, []);

  // Carga inicial + polling cada 30 segundos
  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (!selectedId) return;
    client
      .get(`/api/patients/${selectedId}/summary`)
      .then(({ data }) => setSummary(data))
      .catch(() => setSummary(null));
  }, [selectedId, patients]);

  const createUrgentAppointment = async (patient) => {
    try {
      const { data: doctors } = await client.get("/api/doctors");
      const doctor =
        doctors.find((d) => d.specialty.toLowerCase().includes("urgencias")) || doctors[0];
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(10, 0, 0, 0);
      await client.post("/api/appointments", {
        patient_id: patient.id,
        doctor_id: doctor.id,
        scheduled_date: format(tomorrow, "yyyy-MM-dd'T'HH:mm:ss"),
        specialty: doctor.specialty,
        reason: `Cita urgente manual — P(R)=${patient.risk_score}`,
        priority: "URGENT",
        source: "ALSENE",
        amount: 0,
      });
      toast.success("Cita urgente agendada para mañana 10:00");
    } catch {
      toast.error("No se pudo agendar la cita");
    }
  };

  const setNewField = (k) => (e) =>
    setNewPatient((f) => ({ ...f, [k]: e.target.value }));

  const createPatient = async (e) => {
    e.preventDefault();
    setNewPatientError("");
    setCreatingPatient(true);
    try {
      await client.post("/api/patients", {
        full_name: newPatient.full_name.trim(),
        age: newPatient.age ? Number(newPatient.age) : null,
        gender: newPatient.gender || null,
        phone: newPatient.phone.trim() || null,
        email: newPatient.email.trim() || null,
        diagnosis: newPatient.diagnosis.trim() || null,
        folio: newPatient.folio.trim() || null,
      });
      toast.success("Paciente registrado correctamente");
      setShowNewPatient(false);
      setNewPatient(EMPTY_NEW_PATIENT);
      load();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setNewPatientError(
        typeof detail === "string"
          ? detail
          : Array.isArray(detail)
          ? detail.map((d) => d.msg).join(". ")
          : "No se pudo registrar el paciente. Revisa la conexión con el servidor."
      );
    } finally {
      setCreatingPatient(false);
    }
  };

  const filtered = patients.filter(
    (p) =>
      p.full_name.toLowerCase().includes(search.toLowerCase()) ||
      p.folio.toLowerCase().includes(search.toLowerCase())
  );

  const sp = summary?.patient;

  return (
    <div className="min-h-screen">
      <Sidebar />
      <TopBar title="Dashboard Clínico" search={search} onSearch={setSearch} />

      <main className="ml-[220px] pt-16 p-6 space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mt-6">
          {KPI_DEFS.map((k) => (
            <div
              key={k.key}
              className={`bg-white rounded-xl shadow-card p-5 border-l-4 ${k.border}`}
            >
              <div className={`text-3xl font-extrabold ${k.color}`}>
                {stats ? stats[k.key] : "—"}
              </div>
              <div className="text-sm font-semibold mt-1">{k.label}</div>
              <div className="text-xs text-neutral-500">{k.sub}</div>
            </div>
          ))}
        </div>

        <div className="flex gap-6 items-start flex-col 2xl:flex-row">
          {/* Tabla de pacientes */}
          <div className="bg-white rounded-xl shadow-card overflow-hidden w-full 2xl:w-[700px] shrink-0">
            <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
              <span className="font-bold text-sm">
                Pacientes en telemonitoreo · ordenados por P(R)
              </span>
              <button
                onClick={() => {
                  setNewPatientError("");
                  setShowNewPatient(true);
                }}
                className="px-3 py-1.5 bg-brand-primary text-white text-xs font-bold rounded-lg hover:bg-brand-primary/90 shrink-0"
              >
                + Nuevo Paciente
              </button>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-neutral-500 border-b border-neutral-200">
                  <th className="px-5 py-3">Paciente</th>
                  <th className="px-3 py-3">Diagnóstico</th>
                  <th className="px-3 py-3">Última Lectura</th>
                  <th className="px-3 py-3">P(R)</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-3 py-3">Acción</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p, i) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`cursor-pointer border-b border-neutral-100 hover:bg-brand-primary/5 ${
                      i % 2 ? "bg-neutral-100/50" : ""
                    } ${selectedId === p.id ? "bg-brand-primary/10" : ""}`}
                  >
                    <td className="px-5 py-3">
                      <div className="font-semibold">{p.full_name}</div>
                      <div className="text-xs text-neutral-500">{p.folio}</div>
                    </td>
                    <td className="px-3 py-3 text-xs text-neutral-700 max-w-[160px]">
                      {p.diagnosis}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {p.last_vital ? (
                        <>
                          <div>
                            TA {p.last_vital.ta_systolic}/{p.last_vital.ta_diastolic} · GL{" "}
                            {p.last_vital.glucose}
                          </div>
                          <div className="text-neutral-500">
                            {format(new Date(p.last_vital.recorded_at), "dd/MM HH:mm")}
                          </div>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-3 font-bold">{p.risk_score.toFixed(2)}</td>
                    <td className="px-3 py-3">
                      <RiskBadge score={p.risk_score} level={p.risk_level} showLabel={false} />
                    </td>
                    <td className="px-3 py-3">
                      {p.risk_level === "RED" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/patients/${p.id}`);
                          }}
                          className="px-3 py-1.5 bg-triage-red text-white text-xs font-bold rounded-lg hover:bg-triage-red/90"
                        >
                          Intervenir
                        </button>
                      )}
                      {p.risk_level === "YELLOW" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/patients/${p.id}`);
                          }}
                          className="px-3 py-1.5 bg-triage-yellow text-neutral-900 text-xs font-bold rounded-lg hover:bg-triage-yellow/90"
                        >
                          Revisar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Panel de detalle */}
          <div className="bg-white rounded-xl shadow-card p-5 flex-1 w-full">
            {!summary || !sp ? (
              <div className="text-sm text-neutral-500 py-10 text-center">
                Selecciona un paciente para ver su detalle
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="font-bold">{sp.full_name}</div>
                  <div className="text-xs text-neutral-500">
                    {sp.folio} · {sp.age} años · {sp.diagnosis}
                  </div>
                </div>

                <div
                  className={`rounded-xl p-4 ${
                    summary.risk.level === "RED"
                      ? "bg-triage-redbg"
                      : summary.risk.level === "YELLOW"
                      ? "bg-triage-yellowbg"
                      : "bg-triage-greenbg"
                  }`}
                >
                  <div className="text-xs font-semibold text-neutral-700">
                    Índice de riesgo P(R)
                  </div>
                  <div className="flex items-end gap-3">
                    <div className="text-4xl font-extrabold">
                      {summary.risk.score.toFixed(2)}
                    </div>
                    <div className="pb-1">
                      <RiskBadge score={summary.risk.score} level={summary.risk.level} />
                    </div>
                    <div className="pb-1.5 text-xs text-neutral-700">
                      tendencia:{" "}
                      {summary.risk.trend === "up"
                        ? "↑ al alza"
                        : summary.risk.trend === "down"
                        ? "↓ a la baja"
                        : "→ estable"}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-neutral-700 mb-2">
                    Últimas lecturas
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {summary.recent_vitals.map((v) => (
                      <div key={v.id} className="bg-neutral-100 rounded-lg p-2.5 text-xs">
                        <div className="text-neutral-500">
                          {format(new Date(v.recorded_at), "dd/MM HH:mm")}
                        </div>
                        <div className="font-semibold mt-0.5">
                          TA {v.ta_systolic}/{v.ta_diastolic} · GL {v.glucose}
                        </div>
                        <div className="text-neutral-700">
                          Pulso {v.pulse} · {v.temperature}°C
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-neutral-700 mb-1">
                    Tendencia 7 días
                  </div>
                  <VitalsChart vitals={summary.vitals_7days} height={180} />
                </div>

                {summary.comorbidities.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {summary.comorbidities.map((c) => (
                      <span
                        key={c}
                        className="px-2.5 py-1 bg-neutral-100 text-neutral-700 text-xs font-semibold rounded-full"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex gap-3 pt-1">
                  <button
                    onClick={() => navigate(`/patients/${sp.id}`)}
                    className="flex-1 py-2.5 bg-triage-red text-white text-sm font-bold rounded-lg hover:bg-triage-red/90"
                  >
                    Activar Intervención
                  </button>
                  <button
                    onClick={() => createUrgentAppointment(sp)}
                    className="flex-1 py-2.5 border-2 border-brand-primary text-brand-primary text-sm font-bold rounded-lg hover:bg-brand-primary hover:text-white transition"
                  >
                    Agendar Cita Urgente
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Modal: registrar nuevo paciente */}
      {showNewPatient && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-card-hover w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="font-bold">Registrar nuevo paciente</div>
              <button
                onClick={() => setShowNewPatient(false)}
                className="text-neutral-500 hover:text-neutral-900 text-xl leading-none"
              >
                ×
              </button>
            </div>

            <form onSubmit={createPatient} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Nombre completo *
                </label>
                <input
                  required
                  value={newPatient.full_name}
                  onChange={setNewField("full_name")}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Edad
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    value={newPatient.age}
                    onChange={setNewField("age")}
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Género
                  </label>
                  <select
                    value={newPatient.gender}
                    onChange={setNewField("gender")}
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                  >
                    <option value="">—</option>
                    <option value="F">Femenino</option>
                    <option value="M">Masculino</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Teléfono
                  </label>
                  <input
                    value={newPatient.phone}
                    onChange={setNewField("phone")}
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={newPatient.email}
                    onChange={setNewField("email")}
                    className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Diagnóstico
                </label>
                <input
                  value={newPatient.diagnosis}
                  onChange={setNewField("diagnosis")}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Folio (opcional — se genera automáticamente)
                </label>
                <input
                  value={newPatient.folio}
                  onChange={(e) =>
                    setNewPatient((f) => ({ ...f, folio: e.target.value.toUpperCase() }))
                  }
                  placeholder="SITEP-2026-1000"
                  className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                />
              </div>

              {newPatientError && (
                <div className="bg-triage-redbg text-triage-red text-sm font-semibold rounded-lg px-3 py-2.5">
                  {newPatientError}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNewPatient(false)}
                  className="flex-1 py-2.5 border border-neutral-200 text-neutral-700 text-sm font-bold rounded-lg hover:bg-neutral-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingPatient}
                  className="flex-1 py-2.5 bg-brand-primary text-white text-sm font-bold rounded-lg hover:bg-brand-primary/90 disabled:opacity-60"
                >
                  {creatingPatient ? "Guardando…" : "Registrar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
