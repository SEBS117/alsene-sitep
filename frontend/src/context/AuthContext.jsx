import { createContext, useContext, useState } from "react";
import client from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("alsene_user");
    return stored ? JSON.parse(stored) : null;
  });

  const persistSession = (data) => {
    localStorage.setItem("alsene_token", data.access_token);
    localStorage.setItem("alsene_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const loginStaff = async (email, password) => {
    const { data } = await client.post("/api/auth/login", { email, password });
    return persistSession(data);
  };

  const loginPatient = async (folio, pin) => {
    const { data } = await client.post("/api/auth/login-folio", { folio, pin });
    return persistSession(data);
  };

  const logout = () => {
    localStorage.removeItem("alsene_token");
    localStorage.removeItem("alsene_user");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loginStaff, loginPatient, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
