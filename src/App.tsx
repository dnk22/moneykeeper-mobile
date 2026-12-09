import React from 'react';
import { LogBox } from 'react-native';
import AppNavigators from 'navigation/index';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { AuthProvider } from 'services/auth/AuthProvider';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { CustomKeyboardProvider } from 'libs/custom-keyboard/CustomKeyboardProvider';

LogBox.ignoreAllLogs();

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
