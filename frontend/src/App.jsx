import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import PatientDetail from "./pages/PatientDetail.jsx";
import Appointments from "./pages/Appointments.jsx";
import Doctors from "./pages/Doctors.jsx";
import AdminPanel from "./pages/AdminPanel.jsx";
import PatientPortal from "./pages/PatientPortal.jsx";
import PortalLanding from "./pages/PortalLanding.jsx";
import PortalLogin from "./pages/PortalLogin.jsx";
import PortalAgendar from "./pages/PortalAgendar.jsx";

function RequireRole({ role, children }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to={role === "PATIENT" ? "/portal" : "/login"} replace />;
  }
  if (role && user.role !== role) {
    return <Navigate to={user.role === "STAFF" ? "/dashboard" : "/portal"} replace />;
  }
  return children;
}

// Zona /portal/*: portal completo para el paciente logueado;
// landing pública para visitantes; el staff regresa a su dashboard.
function PortalArea() {
  const { user } = useAuth();
  if (user?.role === "PATIENT") return <PatientPortal />;
  if (user?.role === "STAFF") return <Navigate to="/dashboard" replace />;
  return (
    <Routes>
      <Route index element={<PortalLanding />} />
      <Route path="login" element={<PortalLogin />} />
      <Route path="agendar" element={<PortalAgendar />} />
      <Route path="*" element={<Navigate to="/portal" replace />} />
    </Routes>
  );
}

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route
        path="/"
        element={
          user ? (
            <Navigate to={user.role === "STAFF" ? "/dashboard" : "/portal"} replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to={user.role === "STAFF" ? "/dashboard" : "/portal"} replace />
          ) : (
            <Login />
          )
        }
      />
      <Route
        path="/dashboard"
        element={
          <RequireRole role="STAFF">
            <Dashboard />
          </RequireRole>
        }
      />
      <Route
        path="/patients/:id"
        element={
          <RequireRole role="STAFF">
            <PatientDetail />
          </RequireRole>
        }
      />
      <Route
        path="/appointments"
        element={
          <RequireRole role="STAFF">
            <Appointments />
          </RequireRole>
        }
      />
      <Route
        path="/doctors"
        element={
          <RequireRole role="STAFF">
            <Doctors />
          </RequireRole>
        }
      />
      <Route
        path="/admin"
        element={
          <RequireRole role="STAFF">
            <AdminPanel />
          </RequireRole>
        }
      />
      <Route path="/portal/*" element={<PortalArea />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
