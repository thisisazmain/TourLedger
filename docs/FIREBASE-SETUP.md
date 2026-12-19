# Firebase setup — group sync (owner, one time, free)

Tour Ledger runs in **local demo mode** until this is done: fully
functional on one device, no sync. These steps connect the free
Firebase backend so offline changes sync to the whole group.
No payment method is needed on the free (Spark) plan.

## Steps

1. Go to <https://console.firebase.google.com> and sign in with your
   Google account.
2. **Add project** → name it `Tour Ledger` → you can turn Google
   Analytics **off** → **Create project**.
3. In the project, click the **Web** icon (`</>`) to add a web app.
   Nickname: `Tour Ledger`. Do **not** tick Firebase Hosting.
   Click **Register app**.
4. Firebase shows a `firebaseConfig` object. Copy the whole object
   and give it to Muse, or paste it into `js/firebase-config.js`
   yourself:

   ```js
   window.TOUR_LEDGER_FIREBASE_CONFIG = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "..."
   };
   ```

   This config is **not a password** — it is safe in the public app.
   Access is controlled by the security rules below.
5. Left menu → **Build → Authentication** → **Get started** →
   **Sign-in method** tab → enable **Anonymous** → Save.
   (This is the invisible guest identity — joining with an invite
   code needs no login.)
   Then also enable **Google** on the same tab → pick a support
   email → Save. (Optional for travellers: Google sign-in keeps
   their tours on any phone. Guest tours link over automatically;
   nobody is forced to log in.)
6. Left menu → **Build → Firestore Database** → **Create database** →
   choose a location near Bangladesh (e.g. `asia-south1` Mumbai or
   `asia-southeast1` Singapore) → start in **production mode**.
7. Firestore → **Rules** tab: delete what's there, paste the whole
   contents of `firestore.rules` from this repo, click **Publish**.
8. Firestore → **Indexes** tab → **Single field** → **Add exemption**:
   collection ID `members`, field path `uid`, enable
   **Collection group** scope (ascending). This is required for
   "my tours" discovery (finding your tours on a new phone /
   after Google sign-in); without it that query is rejected.
   (`firestore.indexes.json` in this repo records the same index.)
9. Tell Muse it's done. Then we test together: create a tour on one
   phone/browser, join with the 5-digit code on another, add an
   expense offline on one, go online, and watch it appear on both.
   Also test optional Google sign-in: sign in from More → Account
   and confirm the same tours are still there.

## Free-plan limits (plenty for tour groups)

- 50,000 reads and 20,000 writes per day, 1 GiB storage — a tour
  group uses a tiny fraction of this.
- If a day's quota were ever exceeded, sync pauses until the next day;
  the app keeps working offline and syncs later. Nothing is billed
  unless you manually upgrade and add a payment method.

## Safety notes

- The 5-digit invite code is like a house key: anyone with it can join
  and see that tour (including payment numbers members chose to save).
  Admin can set a member limit, turn joining off, regenerate the code,
  and remove members.
- Security rules enforce: only members read a tour; everyone adds;
  edit/delete only own entries; admin fixes anything; flagging an
  entry cannot change its amount.
- Member limit is enforced by the app; Firestore rules cannot count
  members, so it is a strong guardrail, not a vault door.
