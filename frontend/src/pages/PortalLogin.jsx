import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext.jsx";

export default function PortalLogin() {
  const { loginPatient } = useAuth();
  const navigate = useNavigate();
  const [folio, setFolio] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await loginPatient(folio, pin);
      toast.success(`Hola, ${user.full_name.split(" ")[0]} 👋`);
      navigate("/portal");
    } catch (err) {
      toast.error(err.response?.data?.detail || "No pudimos ingresar. Revisa tu código y tu PIN.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-primary/5 flex justify-center">
      <div className="w-full max-w-[390px] min-h-screen flex flex-col px-5 py-6">
        <Link to="/portal" className="text-base text-brand-primary font-semibold mb-4">
          ← Regresar
        </Link>

        <div className="text-center mb-6">
          <div className="text-4xl mb-3">💙</div>
          <h1 className="text-2xl font-extrabold text-neutral-900">
            Bienvenido a tu portal de salud
          </h1>
          <p className="text-base text-neutral-600 mt-2">
            Ingresa con el código que te dieron en el hospital.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-5">
          <div className="bg-white rounded-2xl shadow-card p-4">
            <label htmlFor="folio" className="block text-base font-bold text-neutral-800 mb-2">
              Tu código de acceso
            </label>
            <input
              id="folio"
              required
              value={folio}
              onChange={(e) => setFolio(e.target.value.toUpperCase())}
              placeholder="SITEP-2026-0847"
              autoComplete="off"
              className="w-full min-h-[56px] px-4 text-base border-2 border-neutral-200 rounded-xl focus:outline-none focus:border-brand-primary"
            />
            <p className="text-base text-neutral-600 mt-2">
              Ejemplo: <span className="font-bold">SITEP-2026-0847</span>
            </p>
            <p className="text-base text-neutral-600">
              Lo encuentras en el papel que te dieron al salir del hospital
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-card p-4">
            <label htmlFor="pin" className="block text-base font-bold text-neutral-800 mb-2">
              Tu PIN (4 números)
            </label>
            <input
              id="pin"
              type="password"
              required
              maxLength={4}
              inputMode="numeric"
              pattern="[0-9]*"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="w-full min-h-[56px] px-4 text-base tracking-[0.5em] border-2 border-neutral-200 rounded-xl focus:outline-none focus:border-brand-primary"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[56px] bg-brand-primary hover:bg-brand-primary/90 text-white text-lg font-bold rounded-2xl transition disabled:opacity-60"
          >
            {loading ? "Ingresando…" : "Entrar a mi portal"}
          </button>
        </form>

        <a
          href="tel:+527221234567"
          className="w-full min-h-[56px] mt-4 border-2 border-neutral-300 text-neutral-700 text-base font-bold rounded-2xl flex items-center justify-center gap-2 hover:bg-white transition"
        >
          📞 ¿No tienes tu código? Llama al hospital
        </a>
      </div>
    </div>
  );
}
