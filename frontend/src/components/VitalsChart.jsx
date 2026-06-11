import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format } from "date-fns";

export default function VitalsChart({ vitals, height = 260 }) {
  const data = (vitals || []).map((v) => ({
    fecha: format(new Date(v.recorded_at), "dd/MM"),
    "TA Sistólica": v.ta_systolic,
    Glucosa: v.glucose,
    Pulso: v.pulse,
  }));

  if (data.length === 0) {
    return (
      <div className="text-sm text-neutral-500 py-8 text-center">
        Sin lecturas registradas
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E8ECF1" />
        <XAxis dataKey="fecha" tick={{ fontSize: 11, fill: "#8E9BB0" }} />
        <YAxis tick={{ fontSize: 11, fill: "#8E9BB0" }} />
        <Tooltip
          contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #E8ECF1" }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <ReferenceLine y={140} stroke="#EF3434" strokeDasharray="4 4" label={{ value: "TA 140", fontSize: 10, fill: "#EF3434", position: "insideTopRight" }} />
        <ReferenceLine y={180} stroke="#F59E0B" strokeDasharray="4 4" label={{ value: "Glucosa 180", fontSize: 10, fill: "#F59E0B", position: "insideTopRight" }} />
        <Line type="monotone" dataKey="TA Sistólica" stroke="#EF3434" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="Glucosa" stroke="#F59E0B" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="Pulso" stroke="#1076F4" strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
