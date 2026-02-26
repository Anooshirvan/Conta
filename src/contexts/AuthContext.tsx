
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
  login: () => Promise<void>;
  logout: () => Promise<void>;
  consumeCredit: (amount: number) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Mock Users
const MOCK_USER: User = {
  id: 'u_1234567890',
  name: 'Contabile User',
  email: 'user@example.com',
  photoURL: 'https://ui-avatars.com/api/?name=Contabile+User&background=C5A065&color=fff',
  credits: 9999 // Unlimited access as requested
};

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

  const login = async () => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    // Simulate login
    setUser(MOCK_USER);
    localStorage.setItem('contabile_auth_user', JSON.stringify(MOCK_USER));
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
    setUser(updatedUser);
    localStorage.setItem('contabile_auth_user', JSON.stringify(updatedUser));
    return true;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, consumeCredit }}>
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
