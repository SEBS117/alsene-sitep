import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import client from "../api/client";
import { useAuth } from "../context/AuthContext.jsx";

const DEFAULT_OPTIONS = ["Agendar cita", "Ver mis citas", "Mis resultados", "Hablar con médico"];

export default function ChatBot() {
  const { user } = useAuth();
  const [sessionId] = useState(() => `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const [messages, setMessages] = useState([
    {
      from: "bot",
      text: `Hola${user?.full_name ? ` ${user.full_name.split(" ")[0]}` : ""} 👋 ¿En qué te puedo ayudar?`,
      options: DEFAULT_OPTIONS,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (text) => {
    const message = (text ?? input).trim();
    if (!message || loading) return;
    setInput("");
    setMessages((m) => [...m, { from: "user", text: message }]);
    setLoading(true);
    try {
      const { data } = await client.post("/api/chatbot", {
        message,
        session_id: sessionId,
        patient_folio: user?.folio || null,
      });
      setMessages((m) => [
        ...m,
        { from: "bot", text: data.reply, options: data.options || null },
      ]);
      if (data.action === "APPOINTMENT_CREATED") {
        toast.success("Cita agendada correctamente");
      }
    } catch {
      setMessages((m) => [
        ...m,
        { from: "bot", text: "Lo siento, ocurrió un error. Intenta de nuevo." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[480px] bg-white rounded-2xl shadow-card overflow-hidden">
      <div className="bg-brand-primary text-white px-4 py-3">
        <div className="font-bold text-sm">Asistente VitaIA 🤖</div>
        <div className="text-[11px] text-white/70">Agenda y gestiona tus citas por chat</div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m, i) => (
          <div key={i}>
            <div
              className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm whitespace-pre-line ${
                m.from === "bot"
                  ? "bg-neutral-100 text-neutral-900 rounded-bl-sm"
                  : "bg-brand-primary text-white ml-auto rounded-br-sm"
              }`}
            >
              {m.text}
            </div>
            {m.from === "bot" && m.options && i === messages.length - 1 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {m.options.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => send(opt)}
                    className="px-3 py-1.5 text-xs font-semibold text-brand-primary border border-brand-primary/40 rounded-full hover:bg-brand-primary hover:text-white transition"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && <div className="text-xs text-neutral-500">Escribiendo…</div>}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex gap-2 p-3 border-t border-neutral-200"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe un mensaje…"
          className="flex-1 px-3 py-2 text-sm bg-neutral-100 rounded-full focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 bg-brand-primary text-white text-sm font-semibold rounded-full disabled:opacity-50"
        >
          Enviar
        </button>
      </form>
    </div>
  );
}
