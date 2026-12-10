import { userService } from '../repositories/remote/user-profile.repository';
import type { TResponse } from 'core/types/response.types';

export async function markUserAsOnboarded(): Promise<TResponse> {
  try {
    await userService.markUserAsOnboarded();
    return {
      success: true,
    };
  } catch (error) {
    return {
      success: false,
    };
  }
}
