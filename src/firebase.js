// src/firebase.js
// All Firebase logic lives here — init, auth, read, write
// We use anonymous auth so users never have to sign up
// Each user gets a silent Firebase session automatically

import { initializeApp } from "firebase/app";
import {
    getAuth,
    signInAnonymously,
    onAuthStateChanged,
} from "firebase/auth";
import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    serverTimestamp,
} from "firebase/firestore";
import { generateShareId } from "./utils/shareId.js";

// ── Firebase config from .env 
const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// ── Initialize Firebase 
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ── PUBLIC: getOrCreateAnonymousUser
// Signs in silently. If already signed in (e.g. returning user same browser),
export async function getOrCreateAnonymousUser() {
    // Check if already signed in
    if (auth.currentUser) return auth.currentUser;

    const user = await new Promise((resolve) => {
        const unsub = onAuthStateChanged(auth, (u) => {
            unsub();
            resolve(u);
        });
    });

    if (user) return user;

    // First time — create anonymous account silently
    const credential = await signInAnonymously(auth);
    return credential.user;
}

// ── PUBLIC: saveResume
// Saves the parsed resume JSON to Firestore.
// Structure in Firestore:
//   resumes/{shareId} → { ownerId, resumeData, createdAt, shareId, pdfBase64?, pdfName?, allowDownload? }
// pdf is optional: { pdfBase64, pdfName, allowDownload } for files small enough to store.
export async function saveResume(resumeData, pdf = null) {

    const user = await getOrCreateAnonymousUser();

    // Generate a short random ID for the shareable URL
    const shareId = generateShareId();

    const docRef = doc(db, "resumes", shareId);

    await setDoc(docRef, {
        shareId,
        ownerId: user.uid,          // who owns this 
        resumeData,                 // the full parsed JSON
        createdAt: serverTimestamp(), // Firestore server time
        views: 0,                   // track how many times it's been viewed
        ...(pdf ? {
            pdfBase64: pdf.pdfBase64,       // original PDF, only when it is 600 KB or less
            pdfName: pdf.pdfName,
            allowDownload: Boolean(pdf.allowDownload),
        } : {}),
    });

    return shareId;
}

// ── PUBLIC: loadResume
// Loads a resume by its shareId.
// Returns { resumeData, pdf } where pdf is { pdfBase64, pdfName, allowDownload } or null.
export async function loadResume(shareId) {
    const docRef = doc(db, "resumes", shareId);
    const snap = await getDoc(docRef);

    if (!snap.exists()) return null;

    const data = snap.data();
    const pdf = data.pdfBase64
        ? { pdfBase64: data.pdfBase64, pdfName: data.pdfName || "resume.pdf", allowDownload: data.allowDownload === true }
        : null;
    return { resumeData: data.resumeData, pdf };
}

// ── PUBLIC: setAllowDownload
// Owner turns recruiter access to the original PDF on or off.
export async function setAllowDownload(shareId, allowDownload) {
    await updateDoc(doc(db, "resumes", shareId), { allowDownload: Boolean(allowDownload) });
}

// ── PUBLIC: isCurrentUserOwner 
// Check if the currently signed-in anonymous user owns a given resume.
export async function isCurrentUserOwner(shareId) {
    const user = auth.currentUser;
    if (!user) return false;

    const docRef = doc(db, "resumes", shareId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return false;

    return snap.data().ownerId === user.uid;
}
