import { createMMKV } from 'react-native-mmkv';

class StorageService {
  private static instance: StorageService;
  private storage: ReturnType<typeof createMMKV>;

  private constructor() {
    this.storage = createMMKV({
      id: 'money-keeper-storage',
      encryptionKey: process.env.MMKV_ENCRYPTION_KEY,
    });
  }

  public static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  public getItem(key: string): string | undefined {
    return this.storage.getString(key);
  }

  public setItem(key: string, value: string): void {
    this.storage.set(key, value);
  }

  public removeItem(key: string): void {
    this.storage.remove(key);
  }

  public clearAll(): void {
    this.storage.clearAll();
  }
}

export const storageService = StorageService.getInstance();
