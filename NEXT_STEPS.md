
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

## 3. Credits System & Billing

The current `AuthContext` gives 9999 mock credits. To implement a real SaaS model:

### A. Data Structure
Add a `credits` field to the `users/{userId}` document in Firestore.

### B. Consuming Credits (Backend)
**Do not** rely on client-side logic (like the current `consumeCredit` function) for real billing, as it can be bypassed.
1.  Create a **Firebase Cloud Function** `generateReport`.
2.  This function should:
    -   Accept the `scenario` data.
    -   Check `db.collection('users').doc(uid).get()` for sufficient credits (> 0).
    -   Run the financial model calculation (move `src/finance/engine.ts` logic to the Cloud Function).
    -   Decrement credits: `transaction.update(userRef, { credits: firebase.firestore.FieldValue.increment(-1) })`.
    -   Return the result.

### C. Selling Credits (Stripe Integration)
1.  Set up **Stripe**.
2.  Create a "Buy Credits" page in the app.
3.  Use **Firebase Extension: Run Payments with Stripe** OR write a Cloud Function:
    -   Create a Stripe Checkout Session.
    -   Webhooks listen for `checkout.session.completed`.
    -   On success, increment the user's credits in Firestore: `credits: firebase.firestore.FieldValue.increment(10)`.

## 4. Deployment

Deploy the React app to Vercel, Netlify, or Firebase Hosting.
