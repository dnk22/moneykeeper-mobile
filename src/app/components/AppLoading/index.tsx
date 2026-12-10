import { useAppStore } from 'app/store/app.store';
import { useAuthStore } from 'modules/auth/store';
import { LoadingIndicatorContainer } from 'ui/components/Loading';
import type { CustomTheme } from 'resources/theme';

function AppLoading({ theme, darkMode }: { theme: CustomTheme; darkMode: boolean }) {
  const isAppLoading = useAppStore((state) => state.appLoading);

  const isInitializing = useAuthStore((state) => state.status === 'initializing');

  if (!isAppLoading && !isInitializing) {
    return <></>;
  }

  return <LoadingIndicatorContainer theme={theme} darkMode={darkMode} />;
}

export default AppLoading;
