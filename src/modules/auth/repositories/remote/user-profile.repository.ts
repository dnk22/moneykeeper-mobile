import { getCurrentUser, requireCurrentUid } from 'core/firebase/auth/auth.client';
import type { FirebaseError } from 'core/firebase';
import {
  readUserData,
  setUserData,
  subscribeToUserData,
  updateUserData,
} from 'core/firebase/database/database.client';
import { FB_PATH } from 'core/firebase/database/database.paths';
import type { UserProfile } from '../../types/user.types';

export class UserService {
  private static instance: UserService;

  private constructor() {}

  public static getInstance(): UserService {
    if (!UserService.instance) {
      UserService.instance = new UserService();
    }
    return UserService.instance;
  }

  /**
   * Lấy User Profile của người dùng hiện tại.
   */
  public async getUserProfile(uid = requireCurrentUid()): Promise<UserProfile | null> {
    return readUserData<UserProfile>(uid, FB_PATH.USER_PROFILE);
  }

  /**
   * Tạo User Profile ban đầu khi người dùng mới đăng ký.
   */
  public async createUserProfile(
    {
      email,
      displayName,
    }: {
      email: string;
      displayName: string;
    },
    uid = requireCurrentUid(),
  ): Promise<void> {
    const now = Date.now();
    const newUserProfile: UserProfile = {
      email,
      displayName,
      isOnboarded: false,
      createdAt: now,
      updatedAt: now,
    };
    await setUserData(uid, FB_PATH.USER_PROFILE, newUserProfile);
  }

  /**
   * Cập nhật trạng thái onboarding thành true.
   */
  public async markUserAsOnboarded(): Promise<void> {
    await updateUserData(requireCurrentUid(), FB_PATH.USER_PROFILE, {
      isOnboarded: true,
      updatedAt: Date.now(),
    });
  }

  /**
   * Cập nhật các thiết lập onboarding hoặc bất kỳ trường nào trong UserProfile.
   */
  public async updateUserProfile(settings: Partial<UserProfile>): Promise<void> {
    await updateUserData(requireCurrentUid(), FB_PATH.USER_PROFILE, {
      ...settings,
      updatedAt: Date.now(),
    });
  }

  /**
   * Lắng nghe thay đổi của User Profile trong Realtime Database.
   * Rất hữu ích nếu bạn muốn cập nhật UI ngay lập tức khi profile thay đổi.
   * @param callback Hàm sẽ được gọi khi dữ liệu profile thay đổi.
   * @returns Một hàm để hủy đăng ký listener.
   */
  public onUserProfileChange(
    callback: (profile: UserProfile | null) => void,
    onError: (error: FirebaseError) => void,
  ): () => void {
    const uid = getCurrentUser()?.uid;
    if (!uid) {
      callback(null);
      return () => {};
    }
    return subscribeToUserData(uid, FB_PATH.USER_PROFILE, callback, onError);
  }
}

export const userService = UserService.getInstance();
