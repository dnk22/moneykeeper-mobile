import { getAuth, type FirebaseAuthTypes } from '@react-native-firebase/auth';
import './config';

const auth = getAuth();

export const firebaseAuthClient = {
  getCurrentUser(): FirebaseAuthTypes.User | null {
    return auth.currentUser;
  },

  onAuthStateChanged(callback: (user: FirebaseAuthTypes.User | null) => void): () => void {
    return auth.onAuthStateChanged(callback);
  },

  signInWithEmailAndPassword(email: string, password: string) {
    return auth.signInWithEmailAndPassword(email, password);
  },

  createUserWithEmailAndPassword(email: string, password: string) {
    return auth.createUserWithEmailAndPassword(email, password);
  },

  signOut() {
    return auth.signOut();
  },

  sendPasswordResetEmail(email: string) {
    return auth.sendPasswordResetEmail(email);
  },

  updateProfile(user: FirebaseAuthTypes.User, profile: Partial<FirebaseAuthTypes.UpdateProfile>) {
    return user.updateProfile(profile);
  },
};
