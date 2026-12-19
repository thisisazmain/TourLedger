/**
 * Tour Ledger — data layer.
 *
 * One API, two modes:
 *  - Local demo mode (no Firebase config): everything in localStorage,
 *    fully functional offline on one device. Invite codes join tours
 *    stored on this device (for preview/testing).
 *  - Firebase mode (js/firebase-config.js filled in): guest-first.
 *    Devices sign in anonymously (no password, invite-code joining
 *    stays frictionless); Google sign-in is an optional upgrade that
 *    LINKS to the guest account so the uid — and every tour and
 *    membership — carries over. Firestore offline persistence +
 *    realtime listeners sync offline changes to the whole group when
 *    a phone comes online. Member document id = auth uid, which is
 *    what firestore.rules checks.
 *
 * State shape (both modes):
 *   { tours, members, contributions, expenses, activity, payments,
 *     meByTour: { tourId: memberId }, activeTourId }
 */
(function (global) {
  "use strict";

  var LOCAL_KEY = "tourLedger.v1";
  var OLD_KEY = "tourExpenseManager.v1"; // pre-rename app, migrated once
  var COLLECTIONS = ["members", "contributions", "expenses", "activity", "payments"];

  function uid() {
    return (
      Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
    );
  }
  function nowIso() {
    return new Date().toISOString();
  }
  function emptyState() {
    return {
      tours: [],
      members: [],
      contributions: [],
      expenses: [],
      activity: [],
      payments: [],
      meByTour: {},
      activeTourId: null,
    };
  }

  var Store = {
    mode: "local",
    uid: null, // device identity (local) or Firebase auth uid
    // { type: "local"|"guest"|"google", uid, name, email, photoURL }
    account: { type: "local", uid: null, name: "", email: "", photoURL: "" },
    syncStatus: "local", // local | synced | pending | offline
    state: emptyState(),
    _onChange: null,
    _fb: null,

    onChange: function (fn) {
      this._onChange = fn;
    },
    _emit: function () {
      if (this._onChange) this._onChange(this.state);
    },

    // Current account: guest (anonymous) is the default; Google is
    // an optional upgrade. Returns a copy.
    authState: function () {
      return Object.assign({}, this.account);
    },

    /* ---------------- init ---------------- */
    init: async function () {
      var config = global.TOUR_LEDGER_FIREBASE_CONFIG;
      if (config && config.apiKey && config.projectId) {
        try {
          await this._initFirebase(config);
          this.mode = "firebase";
          return this.mode;
        } catch (err) {
          console.warn("Firebase init failed, falling back to local mode.", err);
        }
      }
      this._initLocal();
      this.mode = "local";
      return this.mode;
    },

    /* ---------------- local mode ---------------- */
    _initLocal: function () {
      this.account = { type: "local", uid: null, name: "", email: "", photoURL: "" };
      this.uid = localStorage.getItem("tourLedger.deviceId");
      if (!this.uid) {
        this.uid = "dev-" + uid();
        localStorage.setItem("tourLedger.deviceId", this.uid);
      }
      try {
        var raw = localStorage.getItem(LOCAL_KEY);
        if (raw) {
          this.state = Object.assign(emptyState(), JSON.parse(raw));
          return;
        }
      } catch (e) { /* fall through to migration/empty */ }
      this.state = this._migrateOld() || emptyState();
      this._persistLocal();
    },

    _migrateOld: function () {
      try {
        var raw = localStorage.getItem(OLD_KEY);
        if (!raw) return null;
        var old = JSON.parse(raw);
        if (!old.tours || old.tours.length === 0) return null;
        var s = emptyState();
        var self = this;
        s.tours = old.tours.map(function (t) {
          return {
            id: t.id, name: t.name, destination: t.destination || "",
            startDate: t.startDate || "", endDate: t.endDate || "",
            budget: Number(t.expectedBudget) || 0,
            inviteCode: String(Math.floor(10000 + Math.random() * 90000)),
            joiningOpen: true, memberLimit: 0,
            adminUid: self.uid, adminMemberId: null,
            ended: false, createdAt: t.createdAt || nowIso(),
          };
        });
        s.members = (old.members || []).map(function (m) {
          return {
            id: m.id, tourId: m.tourId, name: m.name, phone: m.phone || "",
            bkash: m.bkashNumber || "", nagad: m.nagadNumber || "",
            rocket: m.rocketNumber || "", uid: null, role: "member",
            access: true, joinedAt: nowIso(),
          };
        });
        s.contributions = (old.contributions || []).map(function (c) {
          return {
            id: c.id, tourId: c.tourId, memberId: c.memberId,
            amount: Number(c.amount) || 0, date: c.date || "",
            note: c.note || "", createdByUid: self.uid,
            createdByName: "", updatedByUid: self.uid, updatedByName: "",
            createdAt: nowIso(), updatedAt: nowIso(),
          };
        });
        s.expenses = (old.expenses || []).map(function (e) {
          return {
            id: e.id, tourId: e.tourId, title: e.title,
            amount: Number(e.amount) || 0, category: e.category || "Other",
            kind: "group",
            payerType: e.paidFromWallet === false ? "member" : "wallet",
            payerMemberId: e.paidBy || null, ownerMemberId: null,
            participants: e.participants || [], customSplit: null,
            date: e.date || "", note: e.notes || "",
            createdByUid: self.uid, createdByName: "",
            updatedByUid: self.uid, updatedByName: "",
            createdAt: nowIso(), updatedAt: nowIso(), flagged: null,
          };
        });
        s.activeTourId = s.tours[0] ? s.tours[0].id : null;
        return s;
      } catch (e) {
        return null;
      }
    },

    _persistLocal: function () {
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(this.state));
      } catch (e) {
        console.warn("Could not save locally (storage full?).", e);
      }
    },

    /* ---------------- generic mutations ---------------- */
    // collection: 'tours' or one of COLLECTIONS. obj must have id (+tourId).
    save: function (collection, obj) {
      var list = this.state[collection];
      var idx = list.findIndex(function (x) { return x.id === obj.id; });
      if (idx >= 0) list[idx] = obj;
      else list.push(obj);
      if (this.mode === "firebase") this._fbSave(collection, obj);
      else this._persistLocal();
      this._emit();
      return obj;
    },

    remove: function (collection, id) {
      var obj = this.state[collection].find(function (x) { return x.id === id; });
      this.state[collection] = this.state[collection].filter(function (x) {
        return x.id !== id;
      });
      if (this.mode === "firebase" && obj) this._fbRemove(collection, obj);
      else this._persistLocal();
      this._emit();
    },

    setActiveTour: function (tourId) {
      this.state.activeTourId = tourId;
      if (this.mode === "local") this._persistLocal();
      else localStorage.setItem("tourLedger.activeTourId", tourId || "");
      this._emit();
    },

    setMe: function (tourId, memberId) {
      this.state.meByTour[tourId] = memberId;
      if (this.mode === "local") this._persistLocal();
      this._emit();
    },

    logActivity: function (tourId, type, message, actorName) {
      var entry = {
        id: uid(), tourId: tourId, type: type, message: message,
        actorName: actorName || "", createdByUid: this.uid,
        createdAt: nowIso(),
      };
      this.state.activity.push(entry);
      if (this.state.activity.length > 1000) {
        this.state.activity = this.state.activity.slice(-1000);
      }
      if (this.mode === "firebase") this._fbSave("activity", entry);
      else this._persistLocal();
      return entry;
    },

    /* ---------------- join by invite code ---------------- */
    // Returns { tour } or throws Error with a plain-language message.
    // The caller then creates/picks the member (createMember below).
    findTourByCode: async function (code) {
      code = String(code || "").trim();
      if (!/^\d{5}$/.test(code)) throw new Error("Enter the 5-digit invite code.");
      if (this.mode === "firebase") return this._fbFindTourByCode(code);
      var tour = this.state.tours.find(function (t) {
        return t.inviteCode === code;
      });
      if (!tour) throw new Error("No tour found with that code on this device.");
      return tour;
    },

    checkJoinable: function (tour) {
      if (!tour.joiningOpen) throw new Error("Joining is turned off for this tour. Ask the admin to turn it on.");
      var count = this.state.members.filter(function (m) {
        return m.tourId === tour.id && m.access !== false;
      }).length;
      if (tour.memberLimit > 0 && count >= tour.memberLimit) {
        throw new Error("This tour is full (" + tour.memberLimit + " members). Ask the admin to raise the limit.");
      }
    },

    /* ---------------- Firebase mode ----------------
       Unproven until a real Firebase project is connected (see
       docs/FIREBASE-SETUP.md). Written against the modular SDK v11. */
    _initFirebase: async function (config) {
      var V = "11.0.2";
      var base = "https://www.gstatic.com/firebasejs/" + V + "/";
      var appMod = await import(base + "firebase-app.js");
      var authMod = await import(base + "firebase-auth.js");
      var fsMod = await import(base + "firebase-firestore.js");

      var app = appMod.initializeApp(config);
      var auth = authMod.getAuth(app);
      // Wait for any persisted session first: a returning Google user
      // (or guest) must keep their uid. Only a truly fresh device
      // starts as an anonymous guest.
      var user = await new Promise(function (resolve) {
        var unsub = authMod.onAuthStateChanged(auth, function (u) {
          unsub();
          resolve(u);
        }, function () { resolve(null); });
      });
      if (!user) {
        var cred = await authMod.signInAnonymously(auth);
        user = cred.user;
      }
      this.uid = user.uid;
      this._setAccount(user);

      var db;
      try {
        db = fsMod.initializeFirestore(app, {
          localCache: fsMod.persistentLocalCache({
            tabManager: fsMod.persistentMultipleTabManager(),
          }),
        });
      } catch (e) {
        db = fsMod.getFirestore(app); // persistence unavailable; still syncs online
      }
      var self = this;
      this._fb = { db: db, fs: fsMod, auth: auth, authMod: authMod, unsubs: {} };
      // Keep account + tours in step with auth changes (sign-in,
      // sign-out, another tab). Null is transient during sign-out;
      // signOutGoogle() immediately signs back in as guest.
      authMod.onAuthStateChanged(auth, function (u) {
        if (u) self._handleAuthUser(u);
      });
      this.syncStatus = navigator.onLine ? "synced" : "offline";
      global.addEventListener("online", function () {
        self.syncStatus = "synced"; self._emit();
      });
      global.addEventListener("offline", function () {
        self.syncStatus = "offline"; self._emit();
      });

      this.state.activeTourId =
        localStorage.getItem("tourLedger.activeTourId") || null;
      try {
        await this._fbDiscoverTours();
      } catch (e) {
        // Discovery needs a collection-group index on members.uid
        // (see firestore.indexes.json). Without it, joining by code
        // and syncing still work — only "my tours" auto-discovery
        // is unavailable. Never fall back to local mode for this.
        console.warn("Tour discovery unavailable (index missing?)", e);
      }
    },


    _setAccount: function (user) {
      if (!user) {
        this.account = { type: "guest", uid: null, name: "", email: "", photoURL: "" };
        return;
      }
      var google = (user.providerData || []).some(function (p) {
        return p.providerId === "google.com";
      });
      this.account = {
        type: google ? "google" : "guest",
        uid: user.uid,
        name: user.displayName || "",
        email: user.email || "",
        photoURL: user.photoURL || "",
      };
    },

    // React to an auth user becoming current. Same uid (e.g. guest
    // just linked Google): only the account label changes, tours stay.
    // Different uid: drop the previous account's tours/listeners and
    // rediscover this account's tours.
    _handleAuthUser: function (user) {
      // Listener + explicit call can race; share one handling pass.
      if (this._authPromise && this._authPromiseUid === user.uid) {
        return this._authPromise;
      }
      var self = this;
      this._authPromiseUid = user.uid;
      this._authPromise = this._applyAuthUser(user).then(function () {
        if (self._authPromiseUid === user.uid) self._authPromise = null;
      });
      return this._authPromise;
    },

    _applyAuthUser: async function (user) {
      var sameUid = user.uid === this.uid;
      var prevType = this.account.type;
      this.uid = user.uid;
      this._setAccount(user);
      if (sameUid) {
        if (prevType !== this.account.type) this._emit();
        return;
      }
      this._fbUnsubscribeAll();
      var active = localStorage.getItem("tourLedger.activeTourId") || null;
      this.state = emptyState();
      this.state.activeTourId = active;
      this._emit();
      try {
        await this._fbDiscoverTours();
      } catch (e) {
        console.warn("Tour discovery after auth change failed", e);
      }
      this._emit();
    },

    _fbUnsubscribeAll: function () {
      if (!this._fb) return;
      var unsubs = this._fb.unsubs || {};
      Object.keys(unsubs).forEach(function (tourId) {
        (unsubs[tourId] || []).forEach(function (fn) {
          try { fn(); } catch (e) { /* already gone */ }
        });
      });
      this._fb.unsubs = {};
    },

    /* Optional Google sign-in. Guest stays the default.
       Returns { status, account, warning? }:
       - "linked":    guest account upgraded in place; uid and all
                      tours/memberships carry over.
       - "signed-in": fresh Google sign-in.
       - "already":   already signed in with Google.
       - "switched":  that Google account already existed, so we
                      signed into it instead of linking; tours made
                      as guest on this device do NOT merge (warning
                      explains; rejoin by code + claim name covers it).
       Throws Firebase auth errors (popup closed/blocked etc.) for
       the UI to present. */
    signInWithGoogle: async function () {
      if (this.mode !== "firebase" || !this._fb) {
        var err = new Error("Google sign-in turns on when group sync is connected.");
        err.code = "tour-ledger/local-mode";
        throw err;
      }
      var authMod = this._fb.authMod;
      var auth = this._fb.auth;
      var provider = new authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      var current = auth.currentUser;

      if (current && !current.isAnonymous) {
        await this._handleAuthUser(current);
        return { status: "already", account: this.authState() };
      }
      if (current && current.isAnonymous) {
        try {
          var linked = await authMod.linkWithPopup(current, provider);
          await this._handleAuthUser(linked.user);
          return { status: "linked", account: this.authState() };
        } catch (e) {
          if (e.code !== "auth/credential-already-in-use" &&
              e.code !== "auth/email-already-in-use" &&
              e.code !== "auth/account-exists-with-different-credential") {
            throw e;
          }
          var credential =
            authMod.GoogleAuthProvider.credentialFromError(e);
          var switched = credential
            ? await authMod.signInWithCredential(auth, credential)
            : await authMod.signInWithPopup(auth, provider);
          await this._handleAuthUser(switched.user);
          return {
            status: "switched",
            account: this.authState(),
            warning:
              "This Google account already had its own Tour Ledger " +
              "identity, so we signed you into it. Tours you created " +
              "or joined as guest on this device were not merged. " +
              "To get back into one, join again with its invite code " +
              "and pick your name.",
          };
        }
      }
      var fresh = await authMod.signInWithPopup(auth, provider);
      await this._handleAuthUser(fresh.user);
      return { status: "signed-in", account: this.authState() };
    },

    // Sign out of Google and continue as a fresh guest. Google tours
    // stay safe on the account; they reappear at next Google sign-in.
    signOutGoogle: async function () {
      if (this.mode !== "firebase" || !this._fb) {
        return { status: "local", account: this.authState() };
      }
      var authMod = this._fb.authMod;
      var auth = this._fb.auth;
      await authMod.signOut(auth);
      var cred = await authMod.signInAnonymously(auth);
      await this._handleAuthUser(cred.user);
      return { status: "guest", account: this.authState() };
    },

    _fbDiscoverTours: async function () {
      var fs = this._fb.fs;
      var db = this._fb.db;
      var self = this;
      // Tours I belong to: member docs are keyed by uid.
      var q = fs.query(
        fs.collectionGroup(db, "members"),
        fs.where("uid", "==", this.uid)
      );
      var snap = await fs.getDocs(q);
      var tourIds = {};
      snap.forEach(function (d) {
        var m = d.data();
        if (m.tourId) {
          tourIds[m.tourId] = true;
          self.state.meByTour[m.tourId] = d.id;
        }
      });
      Object.keys(tourIds).forEach(function (tourId) {
        self._fbSubscribeTour(tourId);
      });
      if (!tourIds[this.state.activeTourId]) {
        this.state.activeTourId = Object.keys(tourIds)[0] || null;
      }
    },

    _fbSubscribeTour: function (tourId) {
      var fs = this._fb.fs;
      var db = this._fb.db;
      var self = this;
      if (this._fb.unsubs[tourId]) return;
      var fns = [];
      this._fb.unsubs[tourId] = fns;

      var apply = function (collection, docs) {
        var others = self.state[collection].filter(function (x) {
          return x.tourId !== tourId;
        });
        self.state[collection] = others.concat(docs);
        self._emit();
      };

      fns.push(fs.onSnapshot(fs.doc(db, "tours", tourId), function (d) {
        if (!d.exists()) return;
        var tour = Object.assign({ id: d.id }, d.data());
        var idx = self.state.tours.findIndex(function (t) { return t.id === tourId; });
        if (idx >= 0) self.state.tours[idx] = tour;
        else self.state.tours.push(tour);
        if (!self.state.activeTourId) self.state.activeTourId = tourId;
        self._emit();
      }, function (err) { console.warn("tour listener", err); }));

      COLLECTIONS.forEach(function (collection) {
        fns.push(fs.onSnapshot(
          fs.collection(db, "tours", tourId, collection),
          function (snap) {
            var docs = [];
            var pending = false;
            snap.forEach(function (d) {
              if (d.metadata.hasPendingWrites) pending = true;
              docs.push(Object.assign({ id: d.id }, d.data()));
            });
            self.syncStatus = !navigator.onLine
              ? "offline"
              : pending
                ? "pending"
                : "synced";
            apply(collection, docs);
          },
          function (err) { console.warn(collection + " listener", err); }
        ));
      });
    },

    _fbDocRef: function (collection, obj) {
      var fs = this._fb.fs;
      var db = this._fb.db;
      if (collection === "tours") return fs.doc(db, "tours", obj.id);
      return fs.doc(db, "tours", obj.tourId, collection, obj.id);
    },

    _fbSave: function (collection, obj) {
      var fs = this._fb.fs;
      var data = Object.assign({}, obj);
      delete data.id;
      var self = this;
      this.syncStatus = navigator.onLine ? "pending" : "offline";
      fs.setDoc(this._fbDocRef(collection, obj), data, { merge: true })
        .then(function () {
          if (navigator.onLine) self.syncStatus = "synced";
          self._emit();
        })
        .catch(function (err) { console.warn("Firestore save failed", err); });

      if (collection === "tours" && obj.inviteCode) {
        // Invite-code lookup doc: code -> tour. Rules allow get-by-code
        // for signed-in (anonymous) devices, never listing.
        fs.setDoc(fs.doc(this._fb.db, "inviteCodes", obj.inviteCode), {
          tourId: obj.id,
          joiningOpen: !!obj.joiningOpen,
          adminUid: obj.adminUid,
          updatedAt: nowIso(),
        }, { merge: true }).catch(function (err) {
          console.warn("invite code save failed", err);
        });
        this._fbSubscribeTour(obj.id);
      }
    },

    _fbRemove: function (collection, obj) {
      var fs = this._fb.fs;
      fs.deleteDoc(this._fbDocRef(collection, obj)).catch(function (err) {
        console.warn("Firestore delete failed", err);
      });
    },

    _fbFindTourByCode: async function (code) {
      var fs = this._fb.fs;
      var db = this._fb.db;
      var codeSnap = await fs.getDoc(fs.doc(db, "inviteCodes", code));
      if (!codeSnap.exists()) throw new Error("No tour found with that code.");
      var tourId = codeSnap.data().tourId;
      var tourSnap = await fs.getDoc(fs.doc(db, "tours", tourId));
      if (!tourSnap.exists()) throw new Error("That tour no longer exists.");
      var tour = Object.assign({ id: tourSnap.id }, tourSnap.data());
      // Load current members so the limit check and name picker work.
      var membersSnap = await fs.getDocs(
        fs.collection(db, "tours", tourId, "members")
      );
      var members = [];
      membersSnap.forEach(function (d) {
        members.push(Object.assign({ id: d.id }, d.data()));
      });
      var others = this.state.members.filter(function (m) {
        return m.tourId !== tourId;
      });
      this.state.members = others.concat(members);
      var idx = this.state.tours.findIndex(function (t) { return t.id === tourId; });
      if (idx >= 0) this.state.tours[idx] = tour;
      else this.state.tours.push(tour);
      return tour;
    },

    // After joining/creating in Firebase mode, start listening.
    watchTour: function (tourId) {
      if (this.mode === "firebase") this._fbSubscribeTour(tourId);
    },

    newId: uid,
    nowIso: nowIso,
  };

  global.TourStore = Store;
})(window);
