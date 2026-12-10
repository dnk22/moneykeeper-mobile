import React from 'react';
import { LogBox } from 'react-native';
import AppNavigators from './navigation';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { AuthProvider } from './providers/AuthProvider';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { CustomKeyboardProvider } from 'ui/keyboard/CustomKeyboardProvider';
import { setAuthFailureHandler } from 'core/http/auth-failure';
import { ROUTES } from './navigation/constants/routes';
import navigation from './navigation/helpers/navigate';

LogBox.ignoreAllLogs();
setAuthFailureHandler(() => navigation.navigate(ROUTES.AUTH));

const App = () => {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AuthProvider>
        <KeyboardProvider>
          <CustomKeyboardProvider>
            <AppNavigators />
          </CustomKeyboardProvider>
        </KeyboardProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
};

export default App;
