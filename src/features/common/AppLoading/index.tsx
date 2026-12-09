import { useAppStore } from 'store/app.store';
import { useAuthStore } from 'features/Auth/store/auth.store';
import { memo } from 'react';
import isEqual from 'react-fast-compare';
import { LoadingIndicatorContainer } from 'ui/components/Loading';
import { CustomTheme } from 'resources/theme';

function AppLoading({ theme, darkMode }: { theme: CustomTheme; darkMode: boolean }) {
  const isAppLoading = useAppStore((state) => state.appLoading);

  const isInitializing = useAuthStore((state) => state.status === 'initializing');

  if (!isAppLoading && !isInitializing) {
    return <></>;
  }

  return <LoadingIndicatorContainer theme={theme} darkMode={darkMode} />;
}

export default AppLoading;
