import React from 'react';
import AppNavigators from './navigation';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { AuthProvider } from './providers/AuthProvider';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { CustomKeyboardProvider } from 'ui/keyboard/CustomKeyboardProvider';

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
