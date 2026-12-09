import React, { createContext, useEffect, useState, type PropsWithChildren } from 'react';
import { useAuthStore } from 'features/Auth/store/auth.store';
import { AuthSession } from './session';

type AuthContextType = {
  isLoggedIn: boolean;
  isOnboarded: boolean;
  appLogin: AuthSession['appLogin'];
  appSignup: AuthSession['appSignup'];
  appLogout: AuthSession['appLogout'];
  completeOnboarding: AuthSession['completeOnboarding'];
};

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('Auth context not initialized');
  return context;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session] = useState(() => new AuthSession());
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.userId);
  const onboarding = useAuthStore((state) => state.onboarding);

  useEffect(session.start, [session]);

  const isLoggedIn = status === 'authenticated';
  const isOnboarded = isLoggedIn && onboarding?.userId === userId && onboarding.isCompleted;
  return (
    <AuthContext.Provider value={{
      isLoggedIn,
      isOnboarded,
      appLogin: session.appLogin,
      appSignup: session.appSignup,
      appLogout: session.appLogout,
      completeOnboarding: session.completeOnboarding,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

