import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { UserProfile, UserRole } from '../types';
import { emailService } from './emailService';

const dispatchedWelcomeUids = new Set<string>();

function triggerDefaultWelcomeEmailOnce(profile: Pick<UserProfile, 'uid' | 'email' | 'displayName'>): void {
  if (!profile.uid || !profile.email || dispatchedWelcomeUids.has(profile.uid)) {
    return;
  }
  dispatchedWelcomeUids.add(profile.uid);
  void emailService.sendWelcomeEmail(profile);
}

function formatTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export const authService = {
  /**
   * Signs in the user with Google Popup and ensures their /users/{uid} profile exists in Firestore.
   */
  async signInWithGoogle(): Promise<UserProfile> {
    const credential = await signInWithPopup(auth, googleProvider);
    return await this.ensureUserProfile(credential.user);
  },

  /**
   * Signs in an existing user with Email and Password.
   */
  async signInWithEmail(
    email: string,
    password: string,
    rememberMe = true
  ): Promise<UserProfile> {
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
    } catch {
      // Ignore persistence environment fallback
    }
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    return await this.ensureUserProfile(credential.user);
  },

  /**
   * Registers a new user with Full Name, Email, and Password in Firebase Auth,
   * updates their display name, sends a verification email, triggers the default
   * ChargeSpot Welcome Email, and syncs their profile.
   */
  async registerWithEmail(
    fullName: string,
    email: string,
    password: string
  ): Promise<UserProfile> {
    const cleanName = fullName.trim().slice(0, 100);
    const cleanEmail = email.trim();
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    try {
      await updateProfile(credential.user, { displayName: cleanName });
    } catch {
      // Non-fatal profile metadata update
    }
    try {
      await sendEmailVerification(credential.user);
    } catch {
      // Non-fatal verification email trigger
    }
    const profile = await this.ensureUserProfile(credential.user, cleanName);
    triggerDefaultWelcomeEmailOnce(profile);
    return profile;
  },

  /**
   * Sends a Firebase password reset email to the provided address.
   */
  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email.trim());
  },

  /**
   * Signs out the current Firebase user.
   */
  async logout(): Promise<void> {
    await signOut(auth);
  },

  /**
   * Resolves or creates the Firestore user document at /users/{uid}.
   * Automatically assigns 'admin' role to BOOTSTRAPPED_ADMIN_EMAIL and dispatches
   * the default ChargeSpot Welcome Email whenever a new user document is created.
   */
  async ensureUserProfile(
    fbUser: FirebaseUser,
    customDisplayName?: string
  ): Promise<UserProfile> {
    const userPath = `users/${fbUser.uid}`;
    const userRef = doc(db, 'users', fbUser.uid);

    const isBootstrapAdmin =
      fbUser.emailVerified === true &&
      fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    const fallbackRole: UserRole = isBootstrapAdmin ? 'admin' : 'user';
    const fallbackDisplayName = (
      customDisplayName ||
      fbUser.displayName ||
      fbUser.email?.split('@')[0] ||
      'EV Driver'
    ).slice(0, 100);
    const fallbackEmail = (fbUser.email || 'user@example.com').slice(0, 200);
    const fallbackPhotoURL = (fbUser.photoURL || '').slice(0, 500);

    try {
      const snap = await getDoc(userRef);

      if (snap.exists()) {
        const data = snap.data();
        const resolvedRole: UserRole = isBootstrapAdmin
          ? 'admin'
          : data.role === 'admin'
          ? 'admin'
          : 'user';

        return {
          uid: fbUser.uid,
          email: (data.email || fallbackEmail).slice(0, 200),
          displayName: (customDisplayName || data.displayName || fallbackDisplayName).slice(
            0,
            100
          ),
          photoURL: (data.photoURL || fallbackPhotoURL).slice(0, 500),
          role: resolvedRole,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      }

      await setDoc(userRef, {
        uid: fbUser.uid,
        email: fallbackEmail,
        displayName: fallbackDisplayName,
        photoURL: fallbackPhotoURL,
        role: fallbackRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const newProfile: UserProfile = {
        uid: fbUser.uid,
        email: fallbackEmail,
        displayName: fallbackDisplayName,
        photoURL: fallbackPhotoURL,
        role: fallbackRole,
        createdAt: new Date().toISOString(),
      };

      // Send default app Welcome Email for every newly registered user
      triggerDefaultWelcomeEmailOnce(newProfile);

      return newProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  },

  /**
   * Subscribes to Firebase Auth state changes and resolves the UserProfile.
   */
  subscribeToAuth(
    onChange: (user: UserProfile | null, isAuthReady: boolean) => void
  ): () => void {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        onChange(null, true);
        return;
      }
      try {
        const profile = await this.ensureUserProfile(fbUser);
        onChange(profile, true);
      } catch (err) {
        console.error('Failed to resolve user profile:', err);
        const isBootstrapAdmin =
          fbUser.emailVerified === true &&
          fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
        onChange(
          {
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || 'EV Driver',
            photoURL: fbUser.photoURL || '',
            role: isBootstrapAdmin ? 'admin' : 'user',
            createdAt: new Date().toISOString(),
          },
          true
        );
      }
    });
  },

  /**
   * Admin-only: Subscribes to all users in /users (for the bootstrapped admin).
   */
  subscribeToAllUsers(
    currentUser: UserProfile | null,
    onUpdate: (users: UserProfile[]) => void
  ): () => void {
    if (!currentUser || currentUser.role !== 'admin') {
      onUpdate([]);
      return () => {};
    }

    const isBootstrapAdmin =
      auth.currentUser?.emailVerified === true &&
      currentUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    const q = isBootstrapAdmin
      ? collection(db, 'users')
      : query(collection(db, 'users'), where('uid', '==', currentUser.uid));

    return onSnapshot(
      q,
      (snapshot) => {
        const list: UserProfile[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            uid: data.uid,
            email: data.email,
            displayName: data.displayName,
            photoURL: data.photoURL || '',
            role: data.role === 'admin' ? 'admin' : 'user',
            createdAt: formatTimestamp(data.createdAt),
            updatedAt: formatTimestamp(data.updatedAt),
          };
        });
        onUpdate(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users');
      }
    );
  },

  /**
   * Admin-only: Updates a user's role ('user' or 'admin').
   */
  async updateUserRole(targetUid: string, newRole: UserRole): Promise<void> {
    const path = `users/${targetUid}`;
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        role: newRole,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
};
