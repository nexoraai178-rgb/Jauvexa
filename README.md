# Jauvexa AI — backend add-on

This is a **starter add-on**, not a verified drop-in replacement for your current app. Your existing `index.html`, `main.js`, `firebase.js`, and `package.json` were not provided, so merge and test this with your current project before deploying.

## Included
- Firebase Cloud Functions backend
- Gemini API key stored as a Firebase Functions secret
- Authenticated project generation, gated by server-controlled `users/{uid}.accessPaid`
- Firestore security rules
- Admin dashboard (latest 100 users and payments)
- Admin custom-claim setup script
- Payment order endpoint intentionally disabled until you choose a gateway

## Important payment status
The ₹200 one-time payment flow is **not active yet**. You said the gateway is undecided. Do not mark users as paid manually from the browser and do not trust a client-side payment-success message. Once you choose Razorpay or Cashfree, implement order creation plus signed webhook/signature verification; only verified server events should set `accessPaid: true`.

## Setup
1. Back up your current repository.
2. Copy `functions/`, `public/admin.html`, `public/admin.js`, `public/admin.css`, `firebase.json`, and `firestore.rules` into your project. Merge rather than blindly overwrite existing files.
3. In Firebase Console, enable Authentication providers you use and create a Firestore database.
4. Install Firebase CLI and sign in:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use YOUR_FIREBASE_PROJECT_ID
   ```
5. Set the Gemini secret:
   ```bash
   firebase functions:secrets:set GEMINI_API_KEY
   ```
   Paste the key when prompted. Never put it in `main.js`, `index.html`, GitHub, or `.env` committed to Git.
6. Install backend dependencies and deploy:
   ```bash
   cd functions
   npm install
   cd ..
   firebase deploy --only functions,firestore:rules
   ```
7. Fill the Firebase Web App config in `public/admin.js`. These web config values identify the Firebase project; they are not service-account private keys.
8. Create/sign in to the intended admin user, obtain that user's Firebase Auth UID, then run:
   ```bash
   npm install firebase-admin
   GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json node make-admin.js FIREBASE_AUTH_UID
   ```
   Keep the service-account JSON outside the repository. Sign out/in after setting the claim.
9. Deploy Hosting if desired:
   ```bash
   firebase deploy --only hosting
   ```

## Frontend integration
Call the `generateProject` callable from your signed-in frontend using Firebase Functions SDK. Send `{ prompt: "..." }`. It returns `{ projectId, output }`. The server checks Firebase Authentication and `users/{uid}.accessPaid` before calling Gemini.

The `createPaymentOrder` callable currently returns a clear error until a gateway is selected. `adminListUsers` and `adminListPayments` are admin-claim protected.

## Before production
- Merge the Firebase config with your existing config instead of replacing it blindly.
- Review Firestore rules against your current collections.
- Add App Check, rate limits/quotas, abuse monitoring, backups, and logging alerts.
- Add payment gateway order creation, signature verification, idempotent webhook handling, refunds/disputes, and terms/refund policy.
- Test with a separate Firebase project before production.
