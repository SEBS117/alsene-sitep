import { useEffect, useState } from "react";
import { format } from "date-fns";
import toast from "react-hot-toast";
import client from "../api/client";
import Sidebar from "../components/Sidebar.jsx";
import TopBar from "../components/TopBar.jsx";

export default function Doctors() {
  const [doctors, setDoctors] = useState([]);
  const [selected, setSelected] = useState(null);
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [slots, setSlots] = useState(null);

  useEffect(() => {
    client
      .get("/api/doctors")
      .then(({ data }) => setDoctors(data))
      .catch(() => toast.error("No se pudieron cargar los médicos"));
  }, []);

  useEffect(() => {
    if (!selected) return;
    setSlots(null);
    client
      .get(`/api/doctors/${selected.id}/availability`, { params: { date } })
      .then(({ data }) => setSlots(data.slots))
      .catch(() => setSlots([]));
  }, [selected, date]);

  return (
    <div className="min-h-screen">
      <Sidebar />
      <TopBar title="Médicos" />

      <main className="ml-[220px] pt-16 p-6 grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 content-start">
          {doctors.map((d) => (
            <button
              key={d.id}
              onClick={() => setSelected(d)}
              className={`text-left bg-white rounded-xl shadow-card hover:shadow-card-hover transition p-5 border ${
                selected?.id === d.id ? "border-brand-primary" : "border-transparent"
              }`}
            >
              <div className="w-11 h-11 rounded-full bg-brand-secondary/15 text-brand-secondary font-bold flex items-center justify-center mb-3">
                {d.full_name.replace("Dra. ", "").replace("Dr. ", "")[0]}
              </div>
              <div className="font-bold text-sm">{d.full_name}</div>
              <div className="text-xs text-brand-primary font-semibold mt-0.5">
                {d.specialty}
              </div>
              <div className="text-xs text-neutral-500 mt-2">
                {d.email} · {d.phone}
              </div>
            </button>
          ))}
        </div>

        <div className="bg-white rounded-xl shadow-card p-5 mt-4 h-fit">
          {!selected ? (
            <div className="text-sm text-neutral-500 text-center py-8">
              Selecciona un médico para ver su disponibilidad
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="font-bold text-sm">{selected.full_name}</div>
                <div className="text-xs text-neutral-500">{selected.specialty}</div>
              </div>
              <label className="block text-xs font-semibold text-neutral-700">
                Fecha
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm"
                />
              </label>
              <div>
                <div className="text-xs font-bold text-neutral-700 mb-2">
                  Horarios disponibles
                </div>
                {slots === null ? (
                  <div className="text-xs text-neutral-500">Cargando…</div>
                ) : slots.length === 0 ? (
                  <div className="text-xs text-neutral-500">
                    Sin disponibilidad para esta fecha
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {slots.map((s) => (
                      <span
                        key={s}
                        className="px-2 py-1.5 bg-triage-greenbg text-triage-green text-xs font-semibold rounded-lg text-center"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
