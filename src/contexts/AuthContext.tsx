
import React, { createContext, useContext, useState, useEffect } from 'react';

// Simulated User Interface
export interface User {
  id: string;
  name: string;
  email: string;
  photoURL?: string;
  credits: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: () => Promise<void>; // Google
  loginWithEmail: (email: string) => Promise<void>;
  loginWithPhone: (phone: string) => Promise<void>;
  logout: () => Promise<void>;
  consumeCredit: (amount: number) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper to generate mock user
const createMockUser = (name: string, email: string): User => ({
  id: `u_${Date.now()}`,
  name,
  email,
  photoURL: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=C5A065&color=fff`,
  credits: 50 // Default starter credits
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for persisted session
    const storedUser = localStorage.getItem('contabile_auth_user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const saveUserSession = (user: User) => {
    setUser(user);
    localStorage.setItem('contabile_auth_user', JSON.stringify(user));
  };

  const login = async () => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    // Simulate Google login
    const mockUser = createMockUser("Utente Google", "user@gmail.com");
    saveUserSession(mockUser);
    setLoading(false);
  };

  const loginWithEmail = async (email: string) => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    // Simulate Email login (extract name from email)
    const name = email.split('@')[0] || "Utente";
    const mockUser = createMockUser(name, email);
    saveUserSession(mockUser);
    setLoading(false);
  };

  const loginWithPhone = async (phone: string) => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    // Simulate Phone login
    const mockUser = createMockUser(`User ${phone.slice(-4)}`, `${phone}@phone.auth`);
    saveUserSession(mockUser);
    setLoading(false);
  };

  const logout = async () => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 500));
    setUser(null);
    localStorage.removeItem('contabile_auth_user');
    setLoading(false);
  };

  const consumeCredit = (amount: number): boolean => {
    if (!user) return false;
    if (user.credits < amount) return false;

    const updatedUser = { ...user, credits: user.credits - amount };
    saveUserSession(updatedUser);
    return true;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithEmail, loginWithPhone, logout, consumeCredit }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
