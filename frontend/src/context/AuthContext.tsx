
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
  } from "react";
  import axios from "axios";
  import { apiClient } from "../api/client";
  
  export type UserRole = "ADMIN" | "SALES";
  
  export interface AuthUser {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  }
  
  interface LoginResponse {
    token: string;
    user: AuthUser;
  }
  
  interface AuthContextValue {
    user: AuthUser | null;
    isLoading: boolean;
    isAuthenticated: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => void;
  }
  
  const AuthContext = createContext<AuthContextValue | undefined>(undefined);
  
  function getErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
      return error.response?.data?.message ?? "Something went wrong.";
    }
    return error instanceof Error ? error.message : "Something went wrong.";
  }
  
  export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);
  
    useEffect(() => {
      const token = localStorage.getItem("accessToken");
  
      if (!token) {
        setIsLoading(false);
        return;
      }
  
      apiClient
        .get<{ success: true; data: AuthUser }>("/auth/me")
        .then((response) => setUser(response.data.data))
        .catch(() => {
          localStorage.removeItem("accessToken");
          setUser(null);
        })
        .finally(() => setIsLoading(false));
    }, []);
  
    const login = useCallback(async (email: string, password: string) => {
      try {
        const response = await apiClient.post<{
          success: true;
          data: LoginResponse;
        }>("/auth/login", { email, password });
  
        const { token, user: loggedInUser } = response.data.data;
  
        localStorage.setItem("accessToken", token);
        setUser(loggedInUser);
      } catch (error) {
        throw new Error(getErrorMessage(error));
      }
    }, []);
  
    const logout = useCallback(() => {
      localStorage.removeItem("accessToken");
      setUser(null);
    }, []);
  
    return (
      <AuthContext.Provider
        value={{
          user,
          isLoading,
          isAuthenticated: Boolean(user),
          login,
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
      throw new Error("useAuth must be used inside AuthProvider");
    }
  
    return context;
  }
  