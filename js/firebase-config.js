/**
 * Firebase config for Tour Ledger group sync.
 *
 * Leave this as null to run in local demo mode (fully functional on one
 * device, no sync). To enable group sync, follow docs/FIREBASE-SETUP.md
 * and paste the web config object from your Firebase project here:
 *
 *   window.TOUR_LEDGER_FIREBASE_CONFIG = {
 *     apiKey: "...", authDomain: "...", projectId: "...",
 *     storageBucket: "...", messagingSenderId: "...", appId: "..."
 *   };
 *
 * This config is not a password — Firebase web configs are safe to ship
 * in the app; access is controlled by firestore.rules.
 */
window.TOUR_LEDGER_FIREBASE_CONFIG = null;
