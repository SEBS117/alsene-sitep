import { useNavigate } from "react-router-dom";

export default function PortalLanding() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-brand-primary/5 flex justify-center">
      <div className="w-full max-w-[390px] min-h-screen flex flex-col px-5 py-8">
        <div className="text-center mt-6">
          <div className="text-5xl mb-4">🏥</div>
          <h1 className="text-2xl font-extrabold text-neutral-900">
            Tu portal de salud
          </h1>
          <p className="text-base text-neutral-600 mt-3 leading-relaxed">
            Aquí puedes ver cómo va tu salud y agendar tus citas, fácil y rápido.
          </p>
        </div>

        <div className="flex-1 flex flex-col justify-center gap-4 mt-8">
          <button
            onClick={() => navigate("/portal/login")}
            className="w-full min-h-[64px] bg-brand-primary hover:bg-brand-primary/90 text-white text-lg font-bold rounded-2xl shadow-card-hover transition px-5 flex items-center justify-center gap-3"
          >
            <span className="text-2xl">🔑</span>
            Ingresar con mi código
          </button>

          <button
            onClick={() => navigate("/portal/agendar")}
            className="w-full min-h-[64px] bg-white border-2 border-brand-primary text-brand-primary hover:bg-brand-primary/10 text-lg font-bold rounded-2xl shadow-card transition px-5 flex items-center justify-center gap-3"
          >
            <span className="text-2xl">📅</span>
            Agendar una cita
          </button>

          <p className="text-base text-neutral-500 text-center mt-2">
            Para agendar una cita no necesitas código.
          </p>
        </div>

        <p className="text-sm text-neutral-400 text-center mt-8">
          VitaIA · Tu salud, acompañada por inteligencia
        </p>
      </div>
    </div>
  );
}
