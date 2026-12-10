import { createContext, useContext } from 'react';
import type { FirebaseAuthTypes } from '@react-native-firebase/auth';
import type { FirebaseResponse } from 'core/firebase/types';
import type { TLogin, TRegister } from 'modules/auth/types/auth.types';

type AuthContextValue = {
  isLoggedIn: boolean;
  isOnboarded: boolean;
  appLogin: (input: TLogin) => Promise<FirebaseResponse<{ isOnBoard: boolean; uid: string }>>;
  appSignup: (input: TRegister) => Promise<FirebaseResponse<FirebaseAuthTypes.UserCredential>>;
  appLogout: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('Auth context not initialized');
  return context;
}
