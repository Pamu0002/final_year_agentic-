import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getAuth, type Auth } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Safely access getReactNativePersistence exported by firebase/auth at runtime on React Native
const firebaseAuthModule = require('firebase/auth') as {
  getReactNativePersistence?: (storage: typeof AsyncStorage) => unknown;
};
const getReactNativePersistence = firebaseAuthModule.getReactNativePersistence;

function createAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence:
        typeof getReactNativePersistence === 'function'
          ? (getReactNativePersistence(AsyncStorage) as never)
          : undefined,
    });
  } catch {
    // Already initialized (e.g. during Fast Refresh)
    return getAuth(app);
  }
}

export const auth = createAuth();
