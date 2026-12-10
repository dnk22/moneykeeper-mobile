/**
 * TODO Summary:
 * 1. Authentication Methods:
 *    - [x] Email/Password Sign In
 *    - [x] Email/Password Sign Up
 *    - [ ] Google Sign In
 *    - [ ] Apple Sign In
 *    - [x] Sign Out
 *
 * 2. Password Management:
 *    - [x] Reset Password
 *    - [ ] Change Password
 *    - [ ] Update Email
 *    - [ ] Email Verification
 *
 * 3. Profile Management:
 *    - [x] Update Profile
 *    - [ ] Delete Account
 *    - [ ] Link Authentication Methods
 *    - [ ] Unlink Authentication Methods
 *
 * 4. Session Management:
 *    - [x] Get Current User
 *    - [x] Auth State Listener
 *    - [ ] Session Timeout
 *    - [ ] Force Sign Out
 *
 * 5. Error Handling:
 *    - [x] Basic Error Types
 *    - [ ] Detailed Error Messages
 *    - [ ] Rate Limiting
 *    - [ ] Retry Logic
 *
 * 6. Security Features:
 *    - [ ] Multi-Factor Authentication
 *    - [ ] Account Lockout
 *    - [ ] Security Logs
 *    - [ ] IP Tracking
 */
import type { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { firebaseAuthClient } from 'core/firebase/auth-client';
import { PROFILE_READ_TIMEOUT_MS, readSessionData } from 'core/firebase/read-session-data';
import { FirebaseError, type FirebaseResponse } from 'core/firebase/types';
import defaultSettings from 'modules/settings/constants/settings.defaults';
import { appSettingsFb } from 'modules/settings/repositories/remote/settings.repository';
import { userService } from '../repositories/remote/user-profile.repository';
import type { TLogin, TRegister } from '../types/auth.types';
import { resolveProfileOnboarding } from '../utils/profile-onboarding';

class FirebaseAuthService {
  private assertCurrentUser(uid: string) {
    if (firebaseAuthClient.getCurrentUser()?.uid !== uid) throw new FirebaseError('auth/session-changed', 'Session changed');
  }

  private getSignUpErrorMessage(errorCode: string): string {
    switch (errorCode) {
      case 'auth/email-already-in-use':
        return 'Email này đã được sử dụng bởi tài khoản khác';
      case 'auth/invalid-email':
        return 'Email không hợp lệ';
      case 'auth/operation-not-allowed':
        return 'Đăng ký bằng email/password chưa được kích hoạt';
      case 'auth/weak-password':
        return 'Mật khẩu cần có ít nhất 6 ký tự';
      default:
        return 'Đã có lỗi xảy ra khi đăng ký';
    }
  }

  private getSignInErrorMessage(errorCode: string): string {
    switch (errorCode) {
      case 'user-not-found':
        return 'Người dùng không tồn tại. Vui lòng đăng ký tài khoản mới.';
      case 'wrong-password':
        return 'Mật khẩu không chính xác. Vui lòng thử lại.';
      case 'invalid-email':
        return 'Email không hợp lệ. Vui lòng kiểm tra lại.';
      case 'too-many-requests':
        return 'Quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau.';
      case 'auth/keychain-error':
        return 'Lỗi xác thực. Vui lòng thử lại.';
      default:
        return 'Đã có lỗi xảy ra khi đăng nhập';
    }
  }

  // Authentication Methods
  public async signInWithEmailAndPassword({
    email,
    password,
  }: TLogin): Promise<FirebaseResponse<{ isOnBoard: boolean; uid: string }>> {
    try {
      const credential = await firebaseAuthClient.signInWithEmailAndPassword(email, password);
      const uid = credential.user.uid;
      this.assertCurrentUser(uid);
      const userProfile = await readSessionData(
        userService.getUserProfile(),
        PROFILE_READ_TIMEOUT_MS,
      );
      this.assertCurrentUser(uid);
      return { data: { isOnBoard: resolveProfileOnboarding(userProfile), uid }, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: new FirebaseError(
          error.code || 'unknown',
          this.getSignInErrorMessage(error.code) || error.message,
        ),
      };
    }
  }

  public async signUpWithEmailAndPassword({
    email,
    password,
    displayName,
  }: TRegister): Promise<FirebaseResponse<FirebaseAuthTypes.UserCredential>> {
    try {
      const userCredential = await firebaseAuthClient.createUserWithEmailAndPassword(email, password);

      // If displayName is provided, update the user profile
      if (displayName && userCredential.user) {
        await firebaseAuthClient.updateProfile(userCredential.user, {
          displayName,
        });
      }

      this.assertCurrentUser(userCredential.user.uid);

      // Send email verification
      // await userCredential.user?.sendEmailVerification();

      // Create user profile in the database
      await userService.createUserProfile({ email, displayName });

      this.assertCurrentUser(userCredential.user.uid);

      // Initialize app settings for the new user
      await appSettingsFb.updateSettings({ newSettings: defaultSettings });

      return { data: userCredential, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: new FirebaseError(
          error.code || 'unknown',
          this.getSignUpErrorMessage(error.code) || error.message,
        ),
      };
    }
  }

  public async signOut(): Promise<FirebaseResponse<void>> {
    try {
      await firebaseAuthClient.signOut();
      return { data: undefined, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: new FirebaseError(error.code || 'unknown', error.message),
      };
    }
  }

  public async resetPassword(email: string): Promise<FirebaseResponse<void>> {
    try {
      await firebaseAuthClient.sendPasswordResetEmail(email);
      return { data: undefined, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: new FirebaseError(error.code || 'unknown', error.message),
      };
    }
  }

  public async updateProfile(
    profile: Partial<FirebaseAuthTypes.UpdateProfile>,
  ): Promise<FirebaseResponse<void>> {
    try {
      const user = firebaseAuthClient.getCurrentUser();
      if (!user) {
        throw new Error('No user is currently signed in');
      }
      await firebaseAuthClient.updateProfile(user, profile);
      return { data: undefined, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: new FirebaseError(error.code || 'unknown', error.message),
      };
    }
  }
}

export const fireBaseAuthService = new FirebaseAuthService();
