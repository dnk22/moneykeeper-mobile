import { appSettingsFb } from '../repositories/remote/settings.repository';
import { TResponse } from 'core/types/response.types';

export async function updateOnboardingSettings(payload: any): Promise<TResponse> {
  try {
    await appSettingsFb.updateSettings({ newSettings: payload });
    return {
      success: true,
    };
  } catch (error) {
    return {
      success: false,
    };
  }
}
