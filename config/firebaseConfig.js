import { initializeApp, getApps } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyAVdiBvqBUOtXrTZOTb0_3_66RKRlBYT70",
  authDomain: "turmeric-9389e.firebaseapp.com",
  projectId: "turmeric-9389e",
  storageBucket: "turmeric-9389e.firebasestorage.app",
  messagingSenderId: "869986149358",
  appId: "1:869986149358:web:c2aa53e66bc04c9b6c64ff"
};

// Initialize Firebase
let app;
if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

// Initialize Auth with AsyncStorage persistence
let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage)
  });
} catch (error) {
  auth = getAuth(app);
}

// Initialize Firestore
const db = getFirestore(app);

export { auth, db };
export default app;
