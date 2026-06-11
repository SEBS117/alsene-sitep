import { Link } from "react-router-dom";
import ChatBot from "../components/ChatBot.jsx";

export default function PortalAgendar() {
  return (
    <div className="min-h-screen bg-brand-primary/5 flex justify-center">
      <div className="w-full max-w-[390px] min-h-screen flex flex-col px-5 py-6">
        <Link to="/portal" className="text-base text-brand-primary font-semibold mb-4">
          ← Regresar
        </Link>

        <h1 className="text-xl font-extrabold text-neutral-900 mb-1">
          Agendar una cita
        </h1>
        <p className="text-base text-neutral-600 mb-4">
          Platica con el asistente para encontrar tu cita. No necesitas código.
        </p>

        <ChatBot />

        <p className="text-base text-neutral-500 text-center mt-4">
          ¿Ya tienes tu código?{" "}
          <Link to="/portal/login" className="text-brand-primary font-bold underline">
            Ingresa aquí
          </Link>
        </p>
      </div>
    </div>
  );
}
