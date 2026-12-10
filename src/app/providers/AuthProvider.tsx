import { useEffect, useState, useSyncExternalStore, type PropsWithChildren } from 'react';
import { isAuthStorageReady, subscribeAuthStorage, useAuthStore } from 'modules/auth/store';
import { AuthContext } from '../contracts/auth-context';
import { AuthSession } from '../workflows/auth-session';

export function AuthProvider({ children }: PropsWithChildren) {
  const [session] = useState(() => new AuthSession());
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.userId);
  const onboarding = useAuthStore((state) => state.onboarding);

  useEffect(session.start, [session]);

  const storageReady = useSyncExternalStore(subscribeAuthStorage, isAuthStorageReady);
  const isLoggedIn = storageReady && status === 'authenticated';
  const isOnboarded = isLoggedIn && onboarding?.userId === userId && onboarding.isCompleted;
  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        isOnboarded,
        appLogin: session.appLogin,
        appSignup: session.appSignup,
        appLogout: session.appLogout,
        completeOnboarding: session.completeOnboarding,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
