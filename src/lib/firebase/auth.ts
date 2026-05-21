import { onAuthStateChanged, signInAnonymously, type User } from "firebase/auth";
import { auth, isFirebaseConfigured } from "./config";

function getAuthErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.includes("auth/configuration-not-found")) {
    return "Firebase Auth belum aktif. Buka Firebase Console > Authentication > Sign-in method, lalu aktifkan Anonymous.";
  }

  return error instanceof Error ? error.message : "Gagal masuk ke Firebase Auth.";
}

export function ensureAnonymousSession(
  onReady: (user: User | null) => void,
  onError: (message: string) => void,
) {
  const activeAuth = auth;

  if (!isFirebaseConfigured || !activeAuth) {
    onError("Konfigurasi Firebase belum lengkap. Isi NEXT_PUBLIC_FIREBASE_* di .env.local.");
    onReady(null);
    return () => undefined;
  }

  return onAuthStateChanged(activeAuth, async (user) => {
    try {
      if (user) {
        onReady(user);
        return;
      }

      const credential = await signInAnonymously(activeAuth);
      onReady(credential.user);
    } catch (error) {
      onError(getAuthErrorMessage(error));
      onReady(null);
    }
  });
}
