import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: "📈" },
  { to: "/appointments", label: "Agenda", icon: "📅" },
  { to: "/admin", label: "Citas", icon: "🗂️" },
  { to: "/doctors", label: "Médicos", icon: "🩺" },
];

export default function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside className="fixed left-0 top-0 h-screen w-[220px] bg-brand-dark text-white flex flex-col z-20">
      <div className="px-5 py-6 border-b border-white/10">
        <div className="text-lg font-extrabold tracking-tight">
          ALSENE <span className="text-brand-secondary">×</span> SITEP
        </div>
        <div className="text-[11px] text-white/50 mt-1">
          Telemonitoreo + Agendamiento
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                isActive
                  ? "bg-brand-primary text-white"
                  : "text-white/60 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <span>{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="px-5 py-4 border-t border-white/10">
        <div className="text-sm font-semibold truncate">{user?.full_name}</div>
        <div className="text-[11px] text-white/50 mb-2">Personal de Salud</div>
        <button
          onClick={logout}
          className="text-xs text-white/60 hover:text-white underline"
        >
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
