import React, { createContext, useEffect, useState, type PropsWithChildren } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import { LoadingIndicatorContainer } from 'components/Loading';
import { useAuthStore } from 'features/Auth/store/auth.store';
import { useAppStore } from 'store/app.store';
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
  const [error, setError] = useState<string | null>(null);
  const [session] = useState(() => new AuthSession(setError));
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.userId);
  const onboarding = useAuthStore((state) => state.onboarding);
  const loading = useAppStore((state) => state.appLoading);

  useEffect(session.start, [session]);

  if (error) {
    return (
      <View style={styles.recovery}>
        <Text accessibilityRole="alert">{error}</Text>
        <Button title="Thử lại" onPress={session.retry} disabled={loading} />
        <Button title="Đăng xuất" onPress={session.appLogout} disabled={loading} />
      </View>
    );
  }
  if (status === 'initializing') return <LoadingIndicatorContainer />;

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

const styles = StyleSheet.create({
  recovery: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
});
