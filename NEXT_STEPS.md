
# Next Steps for Production Readiness

This project currently uses a **Simulated Authentication** and **LocalStorage Persistence** layer to function within a sandbox environment. To move to production (SaaS with Google Auth and Real Database), follow these steps using Cursor AI or a developer.

## 1. Authentication (Firebase Auth)

The current `src/contexts/AuthContext.tsx` uses a mock user. You need to replace this with Firebase Authentication.

**Instructions:**
1.  Set up a Firebase Project at [console.firebase.google.com](https://console.firebase.google.com).
2.  Enable **Authentication** and add **Google Sign-In** provider.
3.  Install Firebase SDK: `npm install firebase`.
4.  Create `src/lib/firebase.ts`:
    ```typescript
    import { initializeApp } from 'firebase/app';
    import { getAuth, GoogleAuthProvider } from 'firebase/auth';
    import { getFirestore } from 'firebase/firestore';

    const firebaseConfig = {
      // YOUR FIREBASE CONFIG KEYS HERE
    };

    const app = initializeApp(firebaseConfig);
    export const auth = getAuth(app);
    export const googleProvider = new GoogleAuthProvider();
    export const db = getFirestore(app);
    ```
5.  Update `src/contexts/AuthContext.tsx`:
    -   Replace the mock `login` function with `signInWithPopup(auth, googleProvider)`.
    -   Replace the mock `logout` function with `auth.signOut()`.
    -   Listen to `onAuthStateChanged` in `useEffect` to set the user.

## 2. Database (Firebase Firestore)

The current `src/services/storage.ts` uses `localStorage`. Replace this with Firestore to persist data in the cloud.

**Instructions:**
1.  Update `src/services/storage.ts` to use Firestore methods (`setDoc`, `getDocs`, `doc`, `collection`).
2.  **Schema:**
    -   Collection: `users/{userId}` (User Profile & Credits)
    -   Collection: `users/{userId}/simulations/{simulationId}` (Simulation Data)
3.  **Migration:**
    -   `saveSimulation`: `await setDoc(doc(db, 'users', userId, 'simulations', sim.id), simulation);`
    -   `getAll`: `const snapshot = await getDocs(collection(db, 'users', userId, 'simulations'));`

## 3. Credits System

To implement the credit system:
1.  Add a `credits` field to the User document in Firestore.
2.  Create a Cloud Function (backend) to handle credit deduction securely. Do not deduct credits purely on the client side.
3.  When a user clicks "Generate Analysis" (Step 12), call the Cloud Function to check balance and deduct 1 credit.

## 4. Deployment

Deploy the React app to Vercel, Netlify, or Firebase Hosting.
