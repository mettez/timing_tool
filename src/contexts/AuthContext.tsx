import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase';
import type { UserProfile, UserRole } from '../types';
import {
  AuthContext,
  type AuthContextValue,
  type RegisterParams,
} from './useAuth';

function parseCreatedAt(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [profileError, setProfileError] = useState<string | null>(null);
  const isRegisteringRef = useRef(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setLoading(false);
      return;
    }

    const firestore = db;
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      setUser(firebaseUser);
      setProfileError(null);

      if (!firebaseUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      const userDocRef = doc(firestore, 'users', firebaseUser.uid);

      unsubscribeProfile = onSnapshot(
        userDocRef,
        async (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            const role: UserRole = data.role === 'admin' ? 'admin' : 'huurder';
            setProfile({
              uid: firebaseUser.uid,
              email:
                typeof data.email === 'string' && data.email
                  ? data.email
                  : firebaseUser.email ?? '',
              name:
                typeof data.name === 'string' && data.name
                  ? data.name
                  : firebaseUser.displayName ?? '',
              organization:
                typeof data.organization === 'string' ? data.organization : '',
              role,
              createdAt: parseCreatedAt(data.createdAt),
            });
            setProfileError(null);
            setLoading(false);
            return;
          }

          if (isRegisteringRef.current) {
            return;
          }

          const fallbackName =
            firebaseUser.displayName ||
            firebaseUser.email?.split('@')[0] ||
            'Gebruiker';
          const fallbackEmail = firebaseUser.email ?? '';

          try {
            await setDoc(userDocRef, {
              email: fallbackEmail,
              name: fallbackName,
              organization: '',
              role: 'huurder' as UserRole,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            console.error('Kon gebruikersprofiel niet aanmaken:', err);
            setProfileError(
              'Je profiel kon niet worden opgeslagen in Firestore. Controleer de Firestore-regels.'
            );
            setProfile({
              uid: firebaseUser.uid,
              email: fallbackEmail,
              name: fallbackName,
              organization: '',
              role: 'huurder',
              createdAt: null,
            });
            setLoading(false);
          }
        },
        (err) => {
          console.error('Fout bij ophalen gebruikersprofiel:', err);
          setProfileError(
            'Kon gebruikersprofiel niet laden uit Firestore. Je bent tijdelijk aangemeld als huurder.'
          );
          setProfile({
            uid: firebaseUser.uid,
            email: firebaseUser.email ?? '',
            name:
              firebaseUser.displayName ||
              firebaseUser.email?.split('@')[0] ||
              'Gebruiker',
            organization: '',
            role: 'huurder',
            createdAt: null,
          });
          setLoading(false);
        }
      );
    });

    return () => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
      unsubscribeAuth();
    };
  }, []);

  const login = async (email: string, password: string) => {
    if (!auth) {
      throw new Error('Firebase is nog niet geconfigureerd.');
    }
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const register = async ({
    email,
    password,
    name,
    organization,
  }: RegisterParams) => {
    if (!auth || !db) {
      throw new Error('Firebase is nog niet geconfigureerd.');
    }

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();
    const trimmedOrganization = organization?.trim() ?? '';

    isRegisteringRef.current = true;
    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        trimmedEmail,
        password
      );

      try {
        await updateProfile(credential.user, { displayName: trimmedName });
      } catch {
        // Non-fatal: display name is also stored in Firestore.
      }

      await setDoc(doc(db, 'users', credential.user.uid), {
        email: credential.user.email ?? trimmedEmail,
        name: trimmedName,
        organization: trimmedOrganization,
        role: 'huurder' as UserRole,
        createdAt: serverTimestamp(),
      });
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const value: AuthContextValue = {
    user,
    profile,
    loading,
    profileError,
    isAdmin: profile?.role === 'admin',
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
