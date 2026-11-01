import { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token") || null);
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Sync token to api default header & verify session on mount
  useEffect(() => {
    let isMounted = true;

    const verifySession = async () => {
      const storedToken = localStorage.getItem("token");
      if (!storedToken) {
        if (isMounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const res = await api.get("/me");
        if (isMounted && res.data) {
          setUser(res.data);
          localStorage.setItem("user", JSON.stringify(res.data));
          localStorage.setItem("role", res.data.role);
          localStorage.setItem("username", res.data.username);
        }
      } catch (err) {
        // If token expired or rejected by server
        if (err.response?.status === 401 || err.response?.status === 403) {
          localStorage.removeItem("token");
          localStorage.removeItem("role");
          localStorage.removeItem("username");
          localStorage.removeItem("user");
          if (isMounted) {
            setToken(null);
            setUser(null);
          }
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    verifySession();

    return () => {
      isMounted = false;
    };
  }, [token]);

  const login = async (username, password) => {
    const res = await api.post("/login", {
      username,
      password,
    });

    const { access_token, role, user: userData } = res.data;

    localStorage.setItem("token", access_token);
    localStorage.setItem("role", role);
    localStorage.setItem("username", userData?.username || username);
    localStorage.setItem("user", JSON.stringify(userData || { username, role }));

    setToken(access_token);
    setUser(userData || { username, role });
    return res.data;
  };

  const register = async ({ fullName, username, email, password, confirmPassword }) => {
    const res = await api.post("/register", {
      full_name: fullName,
      username,
      email,
      password,
      confirm_password: confirmPassword,
    });
    return res.data;
  };

  const logout = useCallback(async () => {
    try {
      if (token) {
        await api.post("/logout");
      }
    } catch (err) {
      console.warn("Backend logout notification note:", err);
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      localStorage.removeItem("username");
      localStorage.removeItem("user");
      setToken(null);
      setUser(null);
    }
  }, [token]);

  const role = user?.role || localStorage.getItem("role") || "";
  const isAdmin = role.toLowerCase() === "admin" || role.toLowerCase() === "administrator";
  const isAuthenticated = !!token && !!user;

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        role,
        isAdmin,
        isAuthenticated,
        loading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
