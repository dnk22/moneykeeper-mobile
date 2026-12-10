import { getSecureItem, removeSecureItem, setSecureItem } from 'core/storage';
import { TOKEN_KEYS } from './api.constants';

export interface RefreshTokenResponse {
  access_token: string;
  refresh_token: string;
}

export class AuthService {
  private static instance: AuthService;

  private constructor() {}

  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  public async getAccessToken(): Promise<string | undefined> {
    return getSecureItem(TOKEN_KEYS.ACCESS_TOKEN);
  }

  public async getRefreshToken(): Promise<string | undefined> {
    return getSecureItem(TOKEN_KEYS.REFRESH_TOKEN);
  }

  public async setTokens(tokens: RefreshTokenResponse): Promise<void> {
    await setSecureItem(TOKEN_KEYS.ACCESS_TOKEN, tokens.access_token);
    await setSecureItem(TOKEN_KEYS.REFRESH_TOKEN, tokens.refresh_token);
  }

  public async clearTokens(): Promise<void> {
    await Promise.all([
      removeSecureItem(TOKEN_KEYS.ACCESS_TOKEN),
      removeSecureItem(TOKEN_KEYS.REFRESH_TOKEN),
    ]);
  }

  public async hasValidAccessToken(): Promise<boolean> {
    const token = await this.getAccessToken();
    return !!token;
  }
}

export const authService = AuthService.getInstance();
