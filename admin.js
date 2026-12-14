import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js";

// Replace these values with the Web App config from Firebase Console.
// These are public client config values, not service-account credentials.
const firebaseConfig = {
  apiKey: "REPLACE_WITH_FIREBASE_WEB_API_KEY",
  authDomain: "REPLACE_WITH_PROJECT_ID.firebaseapp.com",
  projectId: "REPLACE_WITH_PROJECT_ID",
  appId: "REPLACE_WITH_FIREBASE_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const functions = getFunctions(app);

const $ = (id) => document.getElementById(id);
const loginPanel = $("loginPanel");
const dashboard = $("dashboard");
const signOutButton = $("signOut");

$("signIn").addEventListener("click", async () => {
  $("loginMessage").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
  } catch (error) {
    $("loginMessage").textContent = error.message;
  }
});

signOutButton.addEventListener("click", () => signOut(auth));
$("refresh").addEventListener("click", loadDashboard);

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    loginPanel.hidden = false;
    dashboard.hidden = true;
    signOutButton.hidden = true;
    return;
  }
  const token = await user.getIdTokenResult(true);
  if (token.claims.admin !== true) {
    $("loginMessage").textContent = "This account does not have admin access.";
    await signOut(auth);
    return;
  }
  loginPanel.hidden = true;
  dashboard.hidden = false;
  signOutButton.hidden = false;
  await loadDashboard();
});

async function loadDashboard() {
  $("dashboardMessage").textContent = "Loading…";
  try {
    const [usersResult, paymentsResult] = await Promise.all([
      httpsCallable(functions, "adminListUsers")({}),
      httpsCallable(functions, "adminListPayments")({})
    ]);
    const users = usersResult.data.users || [];
    const payments = paymentsResult.data.payments || [];
    $("userCount").textContent = users.length;
    $("paidCount").textContent = users.filter((u) => u.accessPaid).length;
    $("usersBody").innerHTML = users.map((u) => `<tr>
      <td>${escapeHtml(u.email)}</td><td>${escapeHtml(u.displayName)}</td>
      <td>${u.accessPaid ? "Paid" : "Unpaid"}</td><td>${escapeHtml(u.uid)}</td>
    </tr>`).join("") || '<tr><td colspan="4">No users found.</td></tr>';
    $("paymentsBody").innerHTML = payments.map((p) => `<tr>
      <td>${escapeHtml(p.provider)}</td><td>₹${(Number(p.amountPaise || 0) / 100).toFixed(2)}</td>
      <td>${escapeHtml(p.status)}</td><td>${escapeHtml(p.uid)}</td>
    </tr>`).join("") || '<tr><td colspan="4">No payment records found.</td></tr>';
    $("dashboardMessage").textContent = "";
  } catch (error) {
    $("dashboardMessage").textContent = error.message;
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
