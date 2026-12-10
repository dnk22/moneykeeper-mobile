import { captureFirebaseSession, requireCurrentUid } from 'core/firebase/auth/auth.client';
import { FB_PATH } from 'core/firebase/database/database.paths';
import type { TSettings } from '../../types/settings.types';
import { readUserData, updateUserData } from 'core/firebase/database/database.client';

export class AppSettings {
  private static instance: AppSettings;

  private constructor() {}

  public static getInstance(): AppSettings {
    if (!AppSettings.instance) {
      AppSettings.instance = new AppSettings();
    }
    return AppSettings.instance;
  }

  /**
   * Lấy trạng thái thiết lập của người dùng.
   * Nếu không có thiết lập nào, sẽ trả về null.
   * @param path Đường dẫn tùy chọn để lấy thiết lập cụ thể.
   * @returns Trả về một phần của TSettings hoặc null nếu không có thiết lập nào.
   */
  public async getSettingStatus(
    path?: string,
    uid = requireCurrentUid(),
  ): Promise<Partial<TSettings> | null> {
    const settingPath = path ? `${FB_PATH.SETTINGS}/${path}` : FB_PATH.SETTINGS;
    return readUserData<TSettings>(uid, settingPath);
  }

  /**
   * Cập nhật thiết lập của người dùng.
   * Nếu không có thiết lập nào, sẽ tạo mới với giá trị mặc định.
   * @param newSettings Thiết lập mới để cập nhật.
   * @returns Trả về void nếu cập nhật thành công, hoặc ném lỗi nếu có lỗi xảy ra.
   */
  public async updateSettings({
    path,
    newSettings,
  }: {
    path?: string;
    newSettings: any;
  }): Promise<Error | void> {
    const uid = requireCurrentUid();
    const assertSession = captureFirebaseSession(uid);
    const currentSettings = await this.getSettingStatus(path, uid);
    assertSession();
    const updatedSettings = { ...currentSettings, ...newSettings };
    const settingPath = path ? `${FB_PATH.SETTINGS}/${path}` : FB_PATH.SETTINGS;
    await updateUserData(uid, settingPath, updatedSettings);
  }
}

export const appSettingsFb = AppSettings.getInstance();
