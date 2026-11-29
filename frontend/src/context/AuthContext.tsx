import { createContext, useContext, useEffect, useState } from "react";

import type { ReactNode } from "react";

import {
  onIdTokenChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
} from "firebase/auth";

import type { User } from "firebase/auth";

import { auth, googleProvider } from "../config/firebase";

interface AuthContextValue {
  user: User | null;
  idToken: string | null;
  loading: boolean;
  error: string | null;

  signIn: (email: string, password: string) => Promise<void>;

  register: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<void>;

  signInWithGoogle: () => Promise<void>;

  signOut: () => Promise<void>;

  resetPassword: (email: string) => Promise<void>;

  verifyEmail: () => Promise<void>;

  getIdToken: () => Promise<string | null>;
}

interface AuthProviderProps {
  children: ReactNode;
}

interface AuthState {
  user: User | null;
  idToken: string | null;
  loading: boolean;
  error: string | null;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, setState] = useState<AuthState>({
    user: null,
    idToken: null,
    loading: true,
    error: null,
  });

  // Observe authentication state and token changes.
  useEffect(() => {
    let active = true;
    let revision = 0;

    const unsubscribe = onIdTokenChanged(auth, async (currentUser) => {
      const currentRevision = ++revision;

      if (!active) return;

      if (!currentUser) {
        setState({
          user: null,
          idToken: null,
          loading: false,
          error: null,
        });

        return;
      }

      setState((previous) => {
        if (previous.user?.uid === currentUser.uid) {
          return previous;
        }

        return {
          user: currentUser,
          idToken: null,
          loading: true,
          error: null,
        };
      });

      try {
        const token = await currentUser.getIdToken();

        if (
          active &&
          currentRevision === revision &&
          auth.currentUser === currentUser
        ) {
          setState({
            user: currentUser,
            idToken: token,
            loading: false,
            error: null,
          });
        }
      } catch {
        if (active && currentRevision === revision) {
          setState({
            user: currentUser,
            idToken: null,
            loading: false,
            error: "Failed to obtain authentication token.",
          });
        }
      }
    });

    return () => {
      active = false;
      revision++;
      unsubscribe();
    };
  }, []);

  // Sign in using an email address and password.
  async function signIn(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }

  // Create a Firebase user account.
  async function register(
    email: string,
    password: string,
    displayName: string,
  ): Promise<void> {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password,
    );

    const currentUser = credential.user;

    if (displayName.trim()) {
      await updateProfile(currentUser, {
        displayName: displayName.trim(),
      });
    }

    await currentUser.getIdToken(true);
  }

  // Sign in using a Google account.
  async function signInWithGoogle(): Promise<void> {
    await signInWithPopup(auth, googleProvider);
  }

  // End the current Firebase session.
  async function signOut(): Promise<void> {
    await firebaseSignOut(auth);
  }

  // Send a password reset email.
  async function resetPassword(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email.trim());
  }

  // Send an email verification message.
  async function verifyEmail(): Promise<void> {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error("Authentication is required.");
    }

    if (!currentUser.emailVerified) {
      await sendEmailVerification(currentUser);
    }
  }

  // Retrieve a valid token for authenticated API requests.
  async function getIdToken(): Promise<string | null> {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      return null;
    }

    const token = await currentUser.getIdToken();

    return auth.currentUser === currentUser ? token : null;
  }

  return (
    <AuthContext.Provider
      value={{
        ...state,
        signIn,
        register,
        signInWithGoogle,
        signOut,
        resetPassword,
        verifyEmail,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
