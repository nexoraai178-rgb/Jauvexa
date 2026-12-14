import "dotenv/config";
import { auth } from "../src/firebase.js";
const uid = process.argv[2];
if (!uid) {
  console.error("Usage: node scripts/make-admin.js FIREBASE_USER_UID");
  process.exit(1);
}
await auth.setCustomUserClaims(uid, { admin: true });
console.log(`Admin role assigned to ${uid}. User must sign out and sign in again.`);
process.exit(0);
