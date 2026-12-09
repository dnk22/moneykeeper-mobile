import { useAuthStore } from 'features/Auth/store/auth.store';
import { fireBaseAuthService } from 'services/firebase/services/auth';
import { FB_PATH } from 'core/firebase/config';
import { appSettingsFb } from '../repositories/remote/settings.repository';
import { useSettingsStore } from '../store/settings.store';
import type { TSettings } from '../types/settings.types';

export async function updateCategoriesConfig(categories: Partial<TSettings['categories']>) {
  const session = useAuthStore.getState();
  if (
    session.status !== 'authenticated' ||
    session.userId !== fireBaseAuthService.getCurrentUser()?.uid
  ) {
    throw new Error('An active session is required to update category settings.');
  }
  const result = await appSettingsFb.updateSettings({
    path: FB_PATH.SETTINGS_CHILD.CATEGORIES,
    newSettings: categories,
  });
  if (result instanceof Error) throw result;
  if (
    session === useAuthStore.getState() &&
    session.userId === fireBaseAuthService.getCurrentUser()?.uid
  ) {
    useSettingsStore.getState().updateSettings({ categories });
  }
}
