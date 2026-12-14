// Run locally with a Firebase service-account JSON kept OUTSIDE this repository:
// GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json node make-admin.js USER_UID
const admin = require("firebase-admin");

async function main() {
  const uid = process.argv[2];
  if (!uid) throw new Error("Usage: node make-admin.js FIREBASE_AUTH_UID");
  admin.initializeApp({ credential: admin.credential.applicationDefault() });
  await admin.auth().setCustomUserClaims(uid, { admin: true });
  console.log(`Admin claim assigned to ${uid}. Ask the user to sign out and sign in again.`);
}
main().catch((error) => { console.error(error); process.exit(1); });
