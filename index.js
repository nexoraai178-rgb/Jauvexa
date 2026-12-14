const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");

admin.initializeApp();

const db = admin.firestore();
const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

const PROJECT_PRICE_PAISE = 20000; // ₹200.00; informational until a gateway is configured.
const GEMINI_MODEL = "gemini-2.5-flash";

function requireAuth(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Please sign in first.");
  }
  return request.auth.uid;
}

function requireAdmin(request) {
  const uid = requireAuth(request);
  if (request.auth.token.admin !== true) {
    throw new HttpsError("permission-denied", "Admin access required.");
  }
  return uid;
}

async function requirePaid(uid) {
  const snap = await db.collection("users").doc(uid).get();
  if (!snap.exists || snap.get("accessPaid") !== true) {
    throw new HttpsError(
      "failed-precondition",
      "One-time access payment is not verified for this account."
    );
  }
}

exports.generateProject = onCall(
  { secrets: [GEMINI_API_KEY], timeoutSeconds: 120, memory: "512MiB" },
  async (request) => {
    const uid = requireAuth(request);
    await requirePaid(uid);

    const prompt = String(request.data?.prompt || "").trim();
    if (!prompt || prompt.length > 12000) {
      throw new HttpsError("invalid-argument", "Prompt is required (max 12,000 characters).");
    }

    const key = GEMINI_API_KEY.value();
    if (!key) throw new HttpsError("failed-precondition", "Gemini API key is not configured.");

    const endpoint =
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(key)}`;

    let response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7 }
        })
      });
    } catch (error) {
      logger.error("Gemini network error", error);
      throw new HttpsError("unavailable", "Could not reach Gemini.");
    }

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      logger.error("Gemini API error", { status: response.status, result });
      throw new HttpsError("internal", "Gemini generation failed. Check server configuration.");
    }

    const output = result?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("\n")
      .trim();

    if (!output) throw new HttpsError("internal", "Gemini returned an empty response.");

    const projectRef = await db.collection("projects").add({
      ownerUid: uid,
      prompt,
      output,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return { projectId: projectRef.id, output };
  }
);

// Deliberately disabled until a payment provider is selected and its signed
// webhook/signature verification is implemented. Never grant access from the client.
exports.createPaymentOrder = onCall(async (request) => {
  requireAuth(request);
  throw new HttpsError(
    "failed-precondition",
    "Payment gateway is not configured yet. Choose Razorpay or Cashfree before accepting payments."
  );
});

// Admin-only callable endpoint. Returns a bounded list, not the entire database.
exports.adminListUsers = onCall(async (request) => {
  requireAdmin(request);
  const snapshot = await db.collection("users").orderBy("createdAt", "desc").limit(100).get();
  return {
    users: snapshot.docs.map((doc) => ({
      uid: doc.id,
      email: doc.get("email") || "",
      displayName: doc.get("displayName") || "",
      accessPaid: doc.get("accessPaid") === true,
      createdAt: doc.get("createdAt")?.toDate?.()?.toISOString?.() || null
    }))
  };
});

exports.adminListPayments = onCall(async (request) => {
  requireAdmin(request);
  const snapshot = await db.collection("payments").orderBy("createdAt", "desc").limit(100).get();
  return {
    payments: snapshot.docs.map((doc) => ({
      id: doc.id,
      uid: doc.get("uid") || "",
      amountPaise: doc.get("amountPaise") || 0,
      status: doc.get("status") || "unknown",
      provider: doc.get("provider") || "",
      createdAt: doc.get("createdAt")?.toDate?.()?.toISOString?.() || null
    }))
  };
});
