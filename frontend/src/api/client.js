import axios from "axios";

const client = axios.create({
  baseURL: "http://localhost:8000",
});

// Agrega el token JWT a cada request
client.interceptors.request.use((config) => {
  const token = localStorage.getItem("alsene_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Si el token expira, regresa al login correspondiente
// (staff → /login, paciente → /portal/login)
const PUBLIC_PATHS = ["/login", "/portal", "/portal/login", "/portal/agendar"];

client.interceptors.response.use(
  (res) => res,
  (error) => {
    const path = window.location.pathname;
    if (error.response?.status === 401 && !PUBLIC_PATHS.includes(path)) {
      localStorage.removeItem("alsene_token");
      localStorage.removeItem("alsene_user");
      window.location.href = path.startsWith("/portal") ? "/portal/login" : "/login";
    }
    return Promise.reject(error);
  }
);

export default client;
