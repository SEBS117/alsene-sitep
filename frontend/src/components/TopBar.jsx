import { useEffect, useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import client from "../api/client";
import { useAuth } from "../context/AuthContext.jsx";

export default function TopBar({ title, search, onSearch }) {
  const { user } = useAuth();
  const [redCount, setRedCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      client
        .get("/api/stats/overview")
        .then(({ data }) => !cancelled && setRedCount(data.red_count))
        .catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const initials = (user?.full_name || "?")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

  return (
    <header className="fixed top-0 left-[220px] right-0 h-16 bg-white border-b border-neutral-200 flex items-center gap-4 px-6 z-10">
      <h1 className="text-lg font-bold flex-1">{title}</h1>

      {onSearch && (
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Buscar paciente o folio…"
          className="w-64 px-3 py-2 text-sm bg-neutral-100 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
        />
      )}

      <span className="text-sm text-neutral-700 capitalize hidden md:block">
        {format(new Date(), "EEEE d 'de' MMMM, yyyy", { locale: es })}
      </span>

      <div className="relative">
        <span className="text-xl">🔔</span>
        {redCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 bg-triage-red text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
            {redCount}
          </span>
        )}
      </div>

      <div className="w-9 h-9 rounded-full bg-brand-primary text-white text-sm font-bold flex items-center justify-center">
        {initials}
      </div>
    </header>
  );
}
