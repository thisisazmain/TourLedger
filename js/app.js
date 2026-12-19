/**
 * Tour Ledger — app UI.
 * Phone-first, one-thumb, English. Quick-add in under 10 seconds:
 * big + -> amount -> category -> Save. Everything else has a smart
 * default and lives under "More".
 */
(function () {
  "use strict";

  var VERSION = "v1.0.0-dev";
  var CATEGORIES = [
    { name: "Food", icon: "🍛" },
    { name: "Transport", icon: "🚌" },
    { name: "Hotel", icon: "🏨" },
    { name: "Tickets", icon: "🎟️" },
    { name: "Shopping", icon: "🛍️" },
    { name: "Tea & Snacks", icon: "☕" },
    { name: "Emergency", icon: "🆘" },
    { name: "Other", icon: "🧾" },
  ];

  var ui = {
    screen: "home",
    expenseFilter: "all", // all | group | personal | flagged
    search: "",
    lastCategory: "Food",
    lastPayerType: "wallet",
  };

  var $app = document.getElementById("app");
  var $nav = document.getElementById("bottom-nav");
  var $sheetRoot = document.getElementById("sheet-root");
  var $toastRoot = document.getElementById("toast-root");

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fmt(n) { return TourMoney.formatMoney(n); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function initials(name) {
    return String(name || "?").trim().split(/\s+/).slice(0, 2)
      .map(function (w) { return w[0].toUpperCase(); }).join("") || "?";
  }
  function catIcon(name) {
    var c = CATEGORIES.find(function (x) { return x.name === name; });
    return c ? c.icon : "🧾";
  }
  function state() { return TourStore.state; }
  function tour() {
    return state().tours.find(function (t) {
      return t.id === state().activeTourId;
    }) || null;
  }
  function members(tourId) {
    return state().members.filter(function (m) { return m.tourId === tourId; });
  }
  function activeMembers(tourId) {
    return members(tourId).filter(function (m) { return m.access !== false; });
  }
  function memberById(id) {
    return state().members.find(function (m) { return m.id === id; }) || null;
  }
  function memberName(id) {
    var m = memberById(id);
    return m ? m.name : "Unknown";
  }
  function me() {
    var t = tour();
    if (!t) return null;
    var id = state().meByTour[t.id];
    return id ? memberById(id) : null;
  }
  function isAdmin() {
    var t = tour(); var m = me();
    return !!(t && m && (t.adminMemberId === m.id || t.adminUid === TourStore.uid && m.uid === TourStore.uid || m.role === "admin" && t.adminMemberId === m.id));
  }
  function canEdit(entry) {
    var m = me();
    if (!m) return false;
    if (isAdmin()) return true;
    return entry.createdByUid === TourStore.uid ||
      entry.createdByMemberId === m.id;
  }
  function tourExpenses(tourId) {
    return state().expenses.filter(function (e) { return e.tourId === tourId; });
  }
  function tourContributions(tourId) {
    return state().contributions.filter(function (c) { return c.tourId === tourId; });
  }
  function settlement() {
    var t = tour();
    return TourMoney.computeSettlement({
      members: members(t.id),
      contributions: tourContributions(t.id),
      expenses: tourExpenses(t.id),
      budget: t.budget,
    });
  }
  function syncLabel() {
    if (TourStore.mode === "local") return { cls: "local", text: "Local demo" };
    if (TourStore.syncStatus === "offline") return { cls: "offline", text: "Offline — will sync" };
    if (TourStore.syncStatus === "pending") return { cls: "pending", text: "Syncing…" };
    return { cls: "", text: "Synced" };
  }
  function stamp(entry) {
    var m = me();
    entry.updatedByUid = TourStore.uid;
    entry.updatedByMemberId = m ? m.id : null;
    entry.updatedByName = m ? m.name : "";
    entry.updatedAt = TourStore.nowIso();
    if (!entry.createdByUid) {
      entry.createdByUid = TourStore.uid;
      entry.createdByMemberId = m ? m.id : null;
      entry.createdByName = m ? m.name : "";
      entry.createdAt = TourStore.nowIso();
    }
    return entry;
  }
  function log(type, message) {
    var t = tour(); var m = me();
    if (t) TourStore.logActivity(t.id, type, message, m ? m.name : "");
  }


  /* ---------------- account (guest default, Google optional) ---------------- */
  function googleMark() {
    return '<svg class="g-mark" viewBox="0 0 48 48" aria-hidden="true">' +
      '<path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>' +
      '<path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>' +
      '<path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.6 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>' +
      '<path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>';
  }
  function accountCardHtml(context) {
    var a = TourStore.authState();
    if (a.type === "google") {
      var avatar = a.photoURL
        ? '<img class="avatar account-photo" src="' + esc(a.photoURL) +
          '" alt="" referrerpolicy="no-referrer">'
        : '<span class="avatar">' + esc(initials(a.name || a.email)) + "</span>";
      return '<div class="card"><h2>Account</h2>' +
        '<div class="account-row">' + avatar +
        '<span class="grow"><span class="title">' +
        esc(a.name || "Google account") + "</span>" +
        '<div class="meta">' + esc(a.email) +
        " · your tours follow you to any phone</div></span></div>" +
        '<button type="button" class="btn btn-block" style="margin-top:12px" ' +
        'data-action="google-signout">Sign out</button></div>';
    }
    var label = context === "welcome"
      ? "Continue with Google" : "Sign in with Google";
    var note = TourStore.mode === "local"
      ? "Optional — keeps your tours on any phone. Turns on when group sync is connected; guest mode works fully until then."
      : "Optional — keeps your tours on any phone. Tours you already made as guest stay with you.";
    return '<div class="card"><h2>' +
      (context === "welcome" ? "Keep your tours" : "Account") + "</h2>" +
      (context === "more"
        ? '<div class="meta" style="margin-bottom:12px">You are in <strong>guest mode</strong> — no login needed, this device is your identity.</div>'
        : "") +
      '<button type="button" class="btn btn-google btn-block" data-action="google-signin">' +
      googleMark() + label + "</button>" +
      '<div class="meta" style="margin-top:10px">' + note + "</div></div>";
  }

  async function googleSignIn() {
    if (TourStore.mode === "local") {
      toast("Google sign-in turns on when group sync is connected");
      return;
    }
    try {
      var result = await TourStore.signInWithGoogle();
      if (result.status === "switched") {
        openSheet(
          "<h2>Signed in with Google</h2>" +
          '<div class="sub">' + esc(result.warning) + "</div>" +
          '<button type="button" class="btn btn-primary btn-block" ' +
          'style="margin-top:16px" data-x="done">Got it</button>',
          function (root, close) {
            root.querySelector('[data-x="done"]').addEventListener("click", close);
          }
        );
      } else if (result.status === "already") {
        toast("Already signed in with Google");
      } else {
        toast("Signed in with Google — your tours stay with you");
      }
      render();
    } catch (err) {
      var code = err && err.code;
      if (code === "auth/popup-closed-by-user" ||
          code === "auth/cancelled-popup-request") {
        toast("Google sign-in cancelled — guest mode still works");
      } else if (code === "auth/popup-blocked") {
        toast("Your browser blocked the Google popup. Allow popups and try again.");
      } else if (code === "auth/network-request-failed") {
        toast("No connection. Google sign-in needs internet once; guest mode works offline.");
      } else if (code === "auth/operation-not-allowed") {
        toast("Google sign-in is not enabled yet in Firebase. Guest mode still works.");
      } else {
        console.warn("Google sign-in failed", err);
        toast("Google sign-in did not work. Guest mode still works.");
      }
    }
  }

  function googleSignOut() {
    confirmSheet(
      "Sign out of Google?",
      "You will continue as guest on this device. Your Google tours " +
        "will not show until you sign in with Google again. " +
        "Nothing is deleted.",
      "Sign out",
      async function () {
        try {
          await TourStore.signOutGoogle();
          ui.screen = "home";
          render();
          toast("Signed out — you are in guest mode");
        } catch (err) {
          console.warn("Google sign-out failed", err);
          toast("Sign-out did not work. Please try again.");
        }
      }
    );
  }

  /* ---------------- toast & sheet ---------------- */
  var toastTimer = null;
  function toast(message, undoFn) {
    $toastRoot.innerHTML =
      '<div class="toast"><span>' + esc(message) + "</span>" +
      (undoFn ? '<button type="button" id="toast-undo">Undo</button>' : "") +
      "</div>";
    if (undoFn) {
      document.getElementById("toast-undo").addEventListener("click", function () {
        undoFn();
        hideToast();
      });
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undoFn ? 5000 : 2600);
  }
  function hideToast() { $toastRoot.innerHTML = ""; }

  function openSheet(html, onMount) {
    $sheetRoot.innerHTML =
      '<div class="sheet-backdrop" id="sheet-backdrop">' +
      '<div class="sheet" role="dialog" aria-modal="true">' +
      '<div class="sheet-grab"></div>' + html + "</div></div>";
    var backdrop = document.getElementById("sheet-backdrop");
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) closeSheet();
    });
    if (onMount) onMount(backdrop.querySelector(".sheet"), closeSheet);
    return backdrop.querySelector(".sheet");
  }
  function closeSheet() { $sheetRoot.innerHTML = ""; }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeSheet();
  });

  function confirmSheet(title, body, confirmLabel, onConfirm, danger) {
    openSheet(
      "<h2>" + esc(title) + '</h2><div class="sub">' + esc(body) + "</div>" +
      '<div class="btn-row" style="margin-top:16px">' +
      '<button type="button" class="btn" data-x="cancel">Cancel</button>' +
      '<button type="button" class="btn ' + (danger ? "btn-danger" : "btn-primary") +
      '" data-x="ok">' + esc(confirmLabel) + "</button></div>",
      function (root, close) {
        root.querySelector('[data-x="cancel"]').addEventListener("click", close);
        root.querySelector('[data-x="ok"]').addEventListener("click", function () {
          close();
          onConfirm();
        });
      }
    );
  }

  /* ---------------- render root ---------------- */
  function render() {
    var t = tour();
    var m = me();
    if (!t || !m) {
      $nav.hidden = true;
      $app.className = "app no-nav";
      renderWelcome();
      return;
    }
    $nav.hidden = false;
    $app.className = "app";
    $nav.querySelectorAll(".nav-btn").forEach(function (b) {
      b.classList.toggle("on", b.dataset.screen === ui.screen);
    });
    if (ui.screen === "home") renderHome();
    else if (ui.screen === "expenses") renderExpenses();
    else if (ui.screen === "settlement") renderSettlement();
    else renderMore();
  }

  function headerHtml(t, s) {
    var sync = syncLabel();
    var pct = Math.min(s.wallet.budgetUsedPct, 100);
    return (
      '<header class="hero">' +
      '<div class="hero-top"><div class="brand"><span class="brand-mark">৳</span>' +
      "<span>Tour Ledger</span><span class=\"version\">" + VERSION + "</span></div>" +
      '<span class="sync-pill"><span class="sync-dot ' + sync.cls + '"></span>' +
      esc(sync.text) + "</span></div>" +
      "<h1>" + esc(t.name) + "</h1>" +
      '<div class="sub">' + esc(t.destination || "Tour") +
      (t.startDate ? " · " + esc(t.startDate) + (t.endDate ? " → " + esc(t.endDate) : "") : "") +
      (t.ended ? ' · <strong>Trip ended</strong>' : "") + "</div>" +
      '<div class="hero-balance"><div class="label">Wallet remaining</div>' +
      '<div class="value">' + fmt(s.wallet.leftover) + "</div></div>" +
      '<div class="hero-row">' +
      '<div class="hero-stat"><div class="label">Collected</div><div class="value">' +
      fmt(s.wallet.totalContributions) + "</div></div>" +
      '<div class="hero-stat"><div class="label">Group spent</div><div class="value">' +
      fmt(s.wallet.totalGroupExpenses) + "</div></div>" +
      '<div class="hero-stat"><div class="label">Members</div><div class="value">' +
      activeMembers(t.id).length + "</div></div></div>" +
      (t.budget > 0
        ? '<div class="progress"><div style="width:' + pct + '%"></div></div>' +
          '<div class="progress-note">Budget ' + fmt(t.budget) + " · " +
          s.wallet.budgetUsedPct + "% used</div>"
        : "") +
      "</header>"
    );
  }

  function expenseRow(e) {
    var m = me();
    var personal = e.kind === "personal";
    var payer = personal
      ? "Only " + memberName(e.ownerMemberId || e.payerMemberId)
      : e.payerType === "wallet"
        ? "Tour Wallet"
        : memberName(e.payerMemberId);
    return (
      '<button type="button" class="row" data-action="open-expense" data-id="' + esc(e.id) + '">' +
      '<span class="cat-icon">' + catIcon(e.category) + "</span>" +
      '<span class="grow"><span class="title">' + esc(e.title || e.category) + "</span>" +
      '<div class="meta">' + esc(e.category) + " · " + esc(e.date || "") +
      " · paid by " + esc(payer) +
      (personal ? "" : " · split " + (e.participants || []).length) + "</div>" +
      '<div class="meta">Added by ' + esc(e.createdByName || memberName(e.createdByMemberId)) +
      (e.updatedByName && e.updatedByName !== e.createdByName
        ? " · edited by " + esc(e.updatedByName) : "") + "</div>" +
      (e.flagged
        ? '<span class="badge danger">⚑ Check this' +
          (e.flagged.note ? ": " + esc(e.flagged.note) : "") + "</span>"
        : "") +
      (personal && m && (e.ownerMemberId === m.id)
        ? ' <span class="badge amber">Only me</span>' : "") +
      "</span>" +
      '<span class="amount neg">-' + fmt(e.amount).replace("-", "") + "</span></button>"
    );
  }

  /* ---------------- welcome ---------------- */
  function renderWelcome() {
    var tours = state().tours;
    $app.innerHTML =
      '<div class="welcome">' +
      '<div class="logo">৳</div>' +
      "<h1>Tour Ledger</h1>" +
      '<div class="tagline">Group tour money, settled clearly.<br>' +
      "Add expenses offline in seconds — the group syncs when online, " +
      "and everyone sees who pays or gets back at the end.</div>" +
      '<div class="card"><h2>Start a tour</h2>' +
      '<div class="meta" style="margin-bottom:12px">You become the admin and get a 5-digit invite code to share with your group.</div>' +
      '<button type="button" class="btn btn-primary btn-block" data-action="create-tour">Create tour</button></div>' +
      '<div class="card"><h2>Join with invite code</h2>' +
      '<label class="field" for="join-code">5-digit code from your admin</label>' +
      '<input id="join-code" class="code-input" type="text" inputmode="numeric" ' +
      'autocomplete="one-time-code" maxlength="5" placeholder="12345">' +
      '<button type="button" class="btn btn-amber btn-block" style="margin-top:12px" data-action="join-tour">Join tour</button></div>' +
      accountCardHtml("welcome") +
      (tours.length
        ? '<div class="section-title">Your tours on this device</div><div class="card"><ul class="list">' +
          tours.map(function (t) {
            return '<li><button type="button" class="row" data-action="open-tour" data-id="' +
              esc(t.id) + '"><span class="grow"><span class="title">' + esc(t.name) +
              '</span><div class="meta">' + esc(t.destination || "") +
              " · code " + esc(t.inviteCode) + "</div></span>" +
              '<span class="chev">›</span></button></li>';
          }).join("") + "</ul></div>"
        : "") +
      '<div class="card"><h2>Just looking?</h2>' +
      '<div class="meta" style="margin-bottom:12px">Open a sample Cox’s Bazar tour with members, wallet money and expenses already filled in. You can delete it anytime.</div>' +
      '<button type="button" class="btn btn-block" data-action="sample-tour">Try sample tour</button></div>' +
      '<p class="meta" style="text-align:center">Tour Ledger ' + VERSION +
      (TourStore.mode === "local"
        ? " · Local demo mode (group sync not connected yet)"
        : TourStore.authState().type === "google"
          ? " · Group sync on · Google account"
          : " · Group sync on · guest mode") + "</p></div>";
  }

  /* ---------------- home ---------------- */
  function renderHome() {
    var t = tour(); var m = me();
    var s = settlement();
    var mine = TourMoney.mySummary(s, m.id);
    var recent = tourExpenses(t.id).slice()
      .sort(function (a, b) { return (b.createdAt || "") < (a.createdAt || "") ? -1 : 1; })
      .slice(0, 5);
    var flagged = tourExpenses(t.id).filter(function (e) { return e.flagged; }).length;

    var finalHtml;
    if (mine.final > 0.005) {
      finalHtml = '<div class="final-banner"><div class="meta">You should get back</div>' +
        '<div class="big">' + fmt(mine.final) + "</div>" +
        '<div class="meta">including ' + fmt(mine.walletReturn) + " wallet return</div></div>";
    } else if (mine.final < -0.005) {
      finalHtml = '<div class="final-banner pay"><div class="meta">You have to pay</div>' +
        '<div class="big">' + fmt(-mine.final) + "</div>" +
        '<div class="meta">See Settlement for who to pay</div></div>';
    } else {
      finalHtml = '<div class="final-banner"><div class="meta">You are even</div>' +
        '<div class="big">' + fmt(0) + "</div>" +
        '<div class="meta">Nothing to pay or get back right now</div></div>';
    }

    $app.innerHTML =
      headerHtml(t, s) +
      finalHtml +
      (flagged
        ? '<div class="card"><strong>⚑ ' + flagged + " expense" + (flagged > 1 ? "s" : "") +
          ' flagged “Check this”</strong><div class="meta">Open Expenses to review.</div></div>'
        : "") +
      '<div class="btn-row" style="margin-bottom:14px">' +
      '<button type="button" class="btn btn-primary" data-action="add-expense">+ Add expense</button>' +
      '<button type="button" class="btn" data-action="add-contribution">Add advance</button></div>' +
      '<div class="card"><div class="card-head"><h2>Recent expenses</h2>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="goto" data-screen="expenses">See all</button></div>' +
      (recent.length
        ? '<ul class="list">' + recent.map(function (e) {
            return "<li>" + expenseRow(e) + "</li>";
          }).join("") + "</ul>"
        : '<div class="empty"><div class="big">🧾</div>No expenses yet.<br>Tap the big + button to add the first one.</div>') +
      "</div>" +
      '<div class="card"><h2>My summary</h2><div class="stat-grid">' +
      stat("I gave (advance)", fmt(mine.contribution)) +
      stat("My share", fmt(mine.share)) +
      stat("Only-me spending", fmt(mine.personal)) +
      stat("My total trip cost", fmt(mine.totalTripCost)) +
      "</div></div>";
  }
  function stat(label, value) {
    return '<div class="stat"><div class="label">' + esc(label) +
      '</div><div class="value">' + esc(value) + "</div></div>";
  }

  /* ---------------- expenses ---------------- */
  function renderExpenses() {
    var t = tour(); var m = me();
    var q = ui.search.trim().toLowerCase();
    var items = tourExpenses(t.id).filter(function (e) {
      if (ui.expenseFilter === "group" && e.kind === "personal") return false;
      if (ui.expenseFilter === "personal" &&
          !(e.kind === "personal" && (e.ownerMemberId === m.id || e.payerMemberId === m.id))) return false;
      if (ui.expenseFilter === "flagged" && !e.flagged) return false;
      if (q) {
        var hay = ((e.title || "") + " " + e.category + " " +
          (e.createdByName || "") + " " + memberName(e.payerMemberId)).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function (a, b) {
      return (b.date || "") < (a.date || "") ? -1 :
        (b.createdAt || "") < (a.createdAt || "") ? -1 : 1;
    });
    var filters = [
      ["all", "All"], ["group", "Group"], ["personal", "Only me"], ["flagged", "⚑ Flagged"],
    ];
    $app.innerHTML =
      '<div class="page-head"><h1>Expenses</h1>' +
      '<div class="sub">Everyone can see who spent what. Tap an expense to edit or flag it.</div></div>' +
      '<input type="search" id="expense-search" placeholder="Search title, category, person…" value="' +
      esc(ui.search) + '" aria-label="Search expenses">' +
      '<div class="filter-row">' +
      filters.map(function (f) {
        return '<button type="button" class="chip' +
          (ui.expenseFilter === f[0] ? " on" : "") +
          '" data-action="filter" data-filter="' + f[0] + '">' + f[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="card">' +
      (items.length
        ? '<ul class="list">' + items.map(function (e) {
            return "<li>" + expenseRow(e) + "</li>";
          }).join("") + "</ul>"
        : '<div class="empty"><div class="big">🧾</div>Nothing here yet.</div>') +
      "</div>";
    var search = document.getElementById("expense-search");
    search.addEventListener("input", function () {
      ui.search = search.value;
      var pos = search.selectionStart;
      renderExpenses();
      var again = document.getElementById("expense-search");
      again.focus();
      try { again.setSelectionRange(pos, pos); } catch (e) {}
    });
  }

  /* ---------------- settlement ---------------- */
  function paymentRecord(from, to) {
    return state().payments.find(function (p) {
      return p.tourId === tour().id && p.from === from && p.to === to;
    }) || null;
  }
  function payButtons(member) {
    if (!member) return "";
    var btns = [];
    [["bKash", member.bkash], ["Nagad", member.nagad], ["Rocket", member.rocket]]
      .forEach(function (pair) {
        if (pair[1]) {
          btns.push('<button type="button" class="btn btn-sm" data-action="copy" data-copy="' +
            esc(pair[1]) + '">Copy ' + pair[0] + " " + esc(pair[1]) + "</button>");
        }
      });
    return btns.length
      ? '<div class="chip-row" style="margin-top:8px">' + btns.join("") + "</div>"
      : '<div class="meta">No payment number saved for ' + esc(member.name) + ".</div>";
  }

  function renderSettlement() {
    var t = tour(); var m = me();
    var s = settlement();
    var mine = TourMoney.mySummary(s, m.id);
    var admin = isAdmin();

    var people = members(t.id).map(function (member) {
      var p = s.perMember[member.id];
      var label = p.final > 0.005
        ? '<span class="badge">Gets back ' + fmt(p.final) + "</span>"
        : p.final < -0.005
          ? '<span class="badge amber">Pays ' + fmt(-p.final) + "</span>"
          : '<span class="badge grey">Even</span>';
      return '<li><div class="row"><span class="avatar">' + esc(initials(member.name)) + "</span>" +
        '<span class="grow"><span class="title">' + esc(member.name) +
        (member.id === m.id ? " (you)" : "") + "</span>" +
        '<div class="meta">Gave ' + fmt(p.contribution) +
        " · share " + fmt(p.share) +
        (p.paidOutOfPocket ? " · paid " + fmt(p.paidOutOfPocket) : "") +
        (p.personal ? " · only-me " + fmt(p.personal) : "") + "</div></span>" +
        label + "</div></li>";
    }).join("");

    var returns = members(t.id).filter(function (member) {
      return Math.abs(s.perMember[member.id].walletReturn) > 0.005;
    }).map(function (member) {
      var r = s.perMember[member.id].walletReturn;
      return '<li><div class="row"><span class="cat-icon">👛</span>' +
        '<span class="grow"><span class="title">Wallet ' +
        (r >= 0 ? "returns " + fmt(r) + " to " : "shortfall " + fmt(-r) + " from ") +
        esc(member.name) + '</span><div class="meta">Leftover shared by how much each person gave</div></span>' +
        '<span class="amount ' + (r >= 0 ? "pos" : "neg") + '">' + fmt(r) + "</span></div></li>";
    }).join("");

    var txs = s.transactions.map(function (tx) {
      var rec = paymentRecord(tx.from, tx.to);
      var paid = !!(rec && rec.paid);
      var changed = paid && Math.abs(rec.amount - tx.amount) > 0.005;
      var canMark = admin || tx.from === m.id || tx.to === m.id;
      return '<li><div class="row" style="align-items:flex-start"><span class="avatar amber">' +
        esc(initials(memberName(tx.from))) + "</span>" +
        '<span class="grow"><span class="title">' + esc(memberName(tx.from)) +
        " → " + esc(memberName(tx.to)) + "</span>" +
        '<div class="meta">' + (paid
          ? "Paid" + (rec.paidAt ? " · " + esc(rec.paidAt.slice(0, 10)) : "")
          : "Not paid yet") + "</div>" +
        (changed
          ? '<span class="badge danger">Amount changed since marked paid (was ' +
            fmt(rec.amount) + ")</span>" : "") +
        payButtons(memberById(tx.to)) +
        (canMark
          ? '<div style="margin-top:8px"><button type="button" class="btn btn-sm ' +
            (paid ? "" : "btn-primary") + '" data-action="toggle-paid" data-from="' +
            esc(tx.from) + '" data-to="' + esc(tx.to) + '" data-amount="' + tx.amount + '">' +
            (paid ? "Undo paid" : "Mark paid") + "</button></div>"
          : "") +
        '</span><span class="amount">' + fmt(tx.amount) + "</span></div></li>";
    }).join("");

    $app.innerHTML =
      '<div class="page-head"><h1>Settlement</h1>' +
      '<div class="sub">' + (t.ended
        ? "Trip ended by admin. Final calculation below."
        : "Live calculation. Admin can mark the trip ended when ready.") +
      "</div></div>" +
      (mine.final > 0.005
        ? '<div class="final-banner"><div class="meta">You should get back</div><div class="big">' + fmt(mine.final) + "</div></div>"
        : mine.final < -0.005
          ? '<div class="final-banner pay"><div class="meta">You have to pay</div><div class="big">' + fmt(-mine.final) + "</div></div>"
          : '<div class="final-banner"><div class="meta">You are even</div><div class="big">' + fmt(0) + "</div></div>") +
      '<div class="card"><h2>Everyone’s final</h2><ul class="list">' + people + "</ul></div>" +
      (returns
        ? '<div class="card"><h2>Wallet leftover</h2><div class="meta" style="margin-bottom:6px">Leftover ' +
          fmt(s.wallet.leftover) + ' goes back to the members who gave it.</div><ul class="list">' +
          returns + "</ul></div>"
        : "") +
      '<div class="card"><h2>Who pays whom</h2>' +
      (txs
        ? '<ul class="list">' + txs + "</ul>"
        : '<div class="empty"><div class="big">🎉</div>Nobody needs to pay anyone.</div>') +
      "</div>" +
      (admin
        ? '<div class="card"><h2>Admin</h2>' +
          (t.ended
            ? '<button type="button" class="btn btn-block" data-action="reopen-trip">Reopen trip</button>' +
              '<div class="meta" style="margin-top:8px">Reopening unlocks editing and recalculates settlement.</div>'
            : '<button type="button" class="btn btn-primary btn-block" data-action="end-trip">Mark trip ended</button>' +
              '<div class="meta" style="margin-top:8px">Optional. Locks editing; you can reopen later if a mistake is found.</div>') +
          "</div>"
        : "");
  }

  /* ---------------- more ---------------- */
  function renderMore() {
    var t = tour(); var m = me(); var admin = isAdmin();
    var s = settlement();
    var mine = TourMoney.mySummary(s, m.id);
    var contribs = tourContributions(t.id).slice()
      .sort(function (a, b) { return (b.date || "") < (a.date || "") ? -1 : 1; });

    $app.innerHTML =
      '<div class="page-head"><h1>More</h1><div class="sub">' +
      esc(t.name) + " · you are " + esc(m.name) + (admin ? " (admin)" : "") +
      "</div></div>" +

      '<div class="card"><h2>My summary</h2><div class="stat-grid">' +
      stat("I gave (advance)", fmt(mine.contribution)) +
      stat("Paid out of pocket", fmt(mine.paidOutOfPocket)) +
      stat("My share", fmt(mine.share)) +
      stat("Only-me spending", fmt(mine.personal)) +
      stat("My total trip cost", fmt(mine.totalTripCost)) +
      stat(mine.final >= 0 ? "I get back" : "I pay", fmt(Math.abs(mine.final))) +
      "</div></div>" +

      accountCardHtml("more") +

      '<div class="card"><div class="card-head"><h2>Advance contributions</h2>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="add-contribution">+ Add</button></div>' +
      (contribs.length
        ? '<ul class="list">' + contribs.map(function (c) {
            return '<li><button type="button" class="row" data-action="open-contribution" data-id="' +
              esc(c.id) + '"><span class="avatar">' + esc(initials(memberName(c.memberId))) + "</span>" +
              '<span class="grow"><span class="title">' + esc(memberName(c.memberId)) + "</span>" +
              '<div class="meta">' + esc(c.date || "") +
              (c.note ? " · " + esc(c.note) : "") +
              " · added by " + esc(c.createdByName || memberName(c.createdByMemberId)) +
              '</div></span><span class="amount pos">+' + fmt(c.amount) + "</span></button></li>";
          }).join("") + "</ul>"
        : '<div class="empty">No advance money yet.</div>') +
      "</div>" +

      '<div class="card"><h2>Group</h2>' +
      menuRow("members", "👥", "Members & invite code",
        activeMembers(t.id).length + " members · code " + t.inviteCode +
        (t.joiningOpen ? "" : " · joining off")) +
      menuRow("activity", "🕘", "Activity & cross-check", "Who added or edited what") +
      menuRow("my-profile", "🪪", "My profile & payment numbers", m.name) +
      "</div>" +

      '<div class="card"><h2>Tour</h2>' +
      (admin ? menuRow("tour-settings", "⚙️", "Tour settings",
        "Name, budget, member limit, joining") : "") +
      menuRow("switch-tour", "🧭", "My tours", state().tours.length + " on this device") +
      menuRow("backup", "💾", "Backup export / import", "Save or restore a JSON file") +
      (TourStore.mode === "local"
        ? menuRow("preview-as", "👀", "Preview as another member",
            "Local demo only — check their view & permissions")
        : "") +
      "</div>" +

      '<p class="meta" style="text-align:center">Tour Ledger ' + VERSION + " · " +
      (TourStore.mode === "local"
        ? "Local demo mode — group sync connects with Firebase (docs/FIREBASE-SETUP.md)"
        : "Group sync on · " + syncLabel().text) + "</p>";
  }
  function menuRow(action, icon, title, sub) {
    return '<button type="button" class="menu-row" data-action="' + action + '">' +
      '<span class="cat-icon">' + icon + '</span><span class="grow">' + esc(title) +
      '<div class="meta">' + esc(sub) + '</div></span><span class="chev">›</span></button>';
  }

  /* ---------------- quick add / expense form ---------------- */
  function openExpenseForm(existing) {
    var t = tour(); var m = me();
    if (t.ended && !existing) { toast("Trip ended. Admin can reopen it."); return; }
    var group = activeMembers(t.id);
    var e = existing || {
      id: TourStore.newId(), tourId: t.id, title: "", amount: "",
      category: ui.lastCategory, kind: "group",
      payerType: ui.lastPayerType, payerMemberId: m.id, ownerMemberId: m.id,
      participants: group.map(function (x) { return x.id; }),
      customSplit: null, date: today(), note: "", flagged: null,
    };
    var kind = e.kind || "group";
    var category = e.category || "Food";
    var participants = new Set(e.participants && e.participants.length
      ? e.participants : group.map(function (x) { return x.id; }));
    var customOn = !!e.customSplit;
    var editable = !existing || canEdit(e);
    var locked = t.ended;

    var sheet = openSheet(
      "<h2>" + (existing ? "Expense" : "Add expense") + "</h2>" +
      (existing
        ? '<div class="sub">Added by ' + esc(e.createdByName || memberName(e.createdByMemberId)) +
          (e.updatedByName ? " · last edited by " + esc(e.updatedByName) : "") + "</div>"
        : '<div class="sub">Amount, category, Save. That’s it.</div>') +
      (e.flagged
        ? '<div class="flag-note">⚑ Check this' +
          (e.flagged.note ? ": " + esc(e.flagged.note) : "") +
          " — flagged by " + esc(e.flagged.byName || "") + "</div>"
        : "") +
      '<div class="amount-input-wrap"><span class="taka">৳</span>' +
      '<input class="amount-input" id="f-amount" type="number" inputmode="decimal" ' +
      'min="0" step="any" placeholder="0" value="' + esc(e.amount || "") + '"' +
      (editable && !locked ? "" : " disabled") + ' aria-label="Amount in taka"></div>' +
      '<div class="quick-amounts">' +
      [100, 200, 500, 1000].map(function (v) {
        return '<button type="button" data-quick="' + v + '">৳' + v + "</button>";
      }).join("") + "</div>" +
      '<label class="field">Category</label><div class="chip-row" id="f-cats">' +
      CATEGORIES.map(function (c) {
        return '<button type="button" class="chip' + (c.name === category ? " on" : "") +
          '" data-cat="' + esc(c.name) + '">' + c.icon + " " + esc(c.name) + "</button>";
      }).join("") + "</div>" +
      '<label class="field">Who is it for?</label>' +
      '<div class="segmented" id="f-kind">' +
      '<button type="button" data-kind="group" class="' + (kind === "group" ? "on" : "") + '">Group</button>' +
      '<button type="button" data-kind="personal" class="' + (kind === "personal" ? "on" : "") + '">Only me</button>' +
      "</div>" +
      '<details class="more" id="f-more"><summary>More details (optional) ›</summary>' +
      '<label class="field" for="f-title">Title</label>' +
      '<input id="f-title" type="text" placeholder="e.g. Lunch at beach" value="' + esc(e.title || "") + '">' +
      '<div id="f-group-fields">' +
      '<label class="field" for="f-payer">Paid by</label>' +
      '<select id="f-payer"><option value="wallet"' +
      (e.payerType === "wallet" ? " selected" : "") + ">👛 Tour Wallet</option>" +
      group.map(function (member) {
        return '<option value="' + esc(member.id) + '"' +
          (e.payerType === "member" && e.payerMemberId === member.id ? " selected" : "") +
          ">" + esc(member.name) + (member.id === m.id ? " (me)" : "") + "</option>";
      }).join("") + "</select>" +
      '<label class="field">Split among</label>' +
      '<div class="participant-grid" id="f-participants">' +
      group.map(function (member) {
        return '<button type="button" class="chip' +
          (participants.has(member.id) ? " on" : "") + '" data-member="' + esc(member.id) + '">' +
          esc(member.name) + "</button>";
      }).join("") + "</div>" +
      '<div class="switch-row"><span><strong>Custom split amounts</strong>' +
      '<div class="meta">Different amount per person</div></span>' +
      '<span class="switch"><input type="checkbox" id="f-custom-on"' +
      (customOn ? " checked" : "") + '><span class="track"></span></span></div>' +
      '<div id="f-custom"></div></div>' +
      '<label class="field" for="f-date">Date</label>' +
      '<input id="f-date" type="date" value="' + esc(e.date || today()) + '">' +
      '<label class="field" for="f-note">Note</label>' +
      '<input id="f-note" type="text" placeholder="Optional" value="' + esc(e.note || "") + '">' +
      "</details>" +
      '<div style="margin-top:18px" class="btn-row">' +
      (existing && editable && !locked
        ? '<button type="button" class="btn btn-danger" id="f-delete">Delete</button>' : "") +
      (editable && !locked
        ? '<button type="button" class="btn btn-primary" id="f-save" style="flex:2">' +
          (existing ? "Save changes" : "Save expense") + "</button>"
        : '<button type="button" class="btn" id="f-close" style="flex:2">Close</button>') +
      "</div>" +
      (existing
        ? '<div class="btn-row" style="margin-top:10px">' +
          (e.flagged
            ? (isAdmin() || canEdit(e)
              ? '<button type="button" class="btn" id="f-resolve">✓ Resolve flag</button>' : "")
            : '<button type="button" class="btn" id="f-flag">⚑ Check this</button>') +
          "</div>"
        : ""),
      function (root, close) {
        var amountInput = root.querySelector("#f-amount");
        if (!existing) setTimeout(function () { amountInput.focus(); }, 60);
        root.querySelectorAll("[data-quick]").forEach(function (b) {
          b.addEventListener("click", function () {
            amountInput.value = b.dataset.quick;
            amountInput.focus();
          });
        });
        root.querySelectorAll("[data-cat]").forEach(function (b) {
          b.addEventListener("click", function () {
            category = b.dataset.cat;
            root.querySelectorAll("[data-cat]").forEach(function (x) {
              x.classList.toggle("on", x === b);
            });
          });
        });
        function syncKind() {
          root.querySelectorAll("[data-kind]").forEach(function (b) {
            b.classList.toggle("on", b.dataset.kind === kind);
          });
          root.querySelector("#f-group-fields").style.display =
            kind === "personal" ? "none" : "";
        }
        root.querySelectorAll("[data-kind]").forEach(function (b) {
          b.addEventListener("click", function () { kind = b.dataset.kind; syncKind(); });
        });
        syncKind();

        function renderCustom() {
          var box = root.querySelector("#f-custom");
          if (!root.querySelector("#f-custom-on").checked) { box.innerHTML = ""; return; }
          var amount = Number(amountInput.value) || 0;
          var ids = Array.from(participants);
          var each = ids.length ? Math.floor((amount / ids.length) * 100) / 100 : 0;
          box.innerHTML = ids.map(function (id) {
            var val = e.customSplit && e.customSplit[id] != null ? e.customSplit[id] : each;
            return '<div class="custom-split-row"><span class="grow">' +
              esc(memberName(id)) + '</span><input type="number" inputmode="decimal" min="0" step="any" ' +
              'data-custom="' + esc(id) + '" value="' + esc(val) + '" aria-label="Share for ' +
              esc(memberName(id)) + '"></div>';
          }).join("") +
          '<div class="meta">Custom amounts must add up to the expense total.</div>';
        }
        root.querySelectorAll("[data-member]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.dataset.member;
            if (participants.has(id)) participants.delete(id);
            else participants.add(id);
            b.classList.toggle("on", participants.has(id));
            renderCustom();
          });
        });
        root.querySelector("#f-custom-on").addEventListener("change", renderCustom);
        amountInput.addEventListener("input", function () {
          if (root.querySelector("#f-custom-on").checked && !e.customSplit) renderCustom();
        });
        renderCustom();

        var closeBtn = root.querySelector("#f-close");
        if (closeBtn) closeBtn.addEventListener("click", close);

        var flagBtn = root.querySelector("#f-flag");
        if (flagBtn) flagBtn.addEventListener("click", function () {
          openFlagForm(e);
        });
        var resolveBtn = root.querySelector("#f-resolve");
        if (resolveBtn) resolveBtn.addEventListener("click", function () {
          e.flagged = null;
          stamp(e);
          TourStore.save("expenses", e);
          log("flag", "Resolved flag on “" + (e.title || e.category) + "”");
          close(); toast("Flag resolved");
        });

        var delBtn = root.querySelector("#f-delete");
        if (delBtn) delBtn.addEventListener("click", function () {
          var snapshot = JSON.parse(JSON.stringify(e));
          TourStore.remove("expenses", e.id);
          log("expense", "Deleted expense “" + (e.title || e.category) + "” " + fmt(e.amount));
          close();
          toast("Expense deleted", function () {
            TourStore.save("expenses", snapshot);
          });
        });

        var saveBtn = root.querySelector("#f-save");
        if (saveBtn) saveBtn.addEventListener("click", function () {
          var amount = Number(amountInput.value);
          if (!amount || amount <= 0) { toast("Enter an amount first"); amountInput.focus(); return; }
          var title = root.querySelector("#f-title").value.trim();
          var payerSel = root.querySelector("#f-payer").value;
          var customSplit = null;
          if (kind === "group") {
            if (participants.size === 0) { toast("Pick at least one person to split among"); return; }
            if (root.querySelector("#f-custom-on").checked) {
              customSplit = {};
              var sum = 0;
              root.querySelectorAll("[data-custom]").forEach(function (input) {
                var v = Number(input.value) || 0;
                customSplit[input.dataset.custom] = v;
                sum += v;
              });
              if (Math.abs(sum - amount) > 0.01) {
                toast("Custom amounts add up to " + fmt(sum) + ", not " + fmt(amount));
                return;
              }
            }
          }
          var saved = stamp(Object.assign({}, e, {
            title: title || category,
            amount: amount,
            category: category,
            kind: kind,
            payerType: kind === "personal" ? "member" : (payerSel === "wallet" ? "wallet" : "member"),
            payerMemberId: kind === "personal" ? m.id : (payerSel === "wallet" ? null : payerSel),
            ownerMemberId: kind === "personal" ? m.id : null,
            participants: kind === "personal" ? [m.id] : Array.from(participants),
            customSplit: kind === "personal" ? null : customSplit,
            date: root.querySelector("#f-date").value || today(),
            note: root.querySelector("#f-note").value.trim(),
          }));
          ui.lastCategory = category;
          ui.lastPayerType = saved.payerType;
          TourStore.save("expenses", saved);
          log("expense", (existing ? "Edited" : "Added") + " expense “" +
            saved.title + "” " + fmt(saved.amount) +
            (saved.kind === "personal" ? " (only me)" : ""));
          close();
          if (!existing) {
            toast("Saved " + fmt(amount) + " · " + category, function () {
              TourStore.remove("expenses", saved.id);
            });
          } else {
            toast("Expense saved");
          }
        });
      }
    );
    return sheet;
  }

  function openFlagForm(expense) {
    openSheet(
      "<h2>⚑ Check this</h2>" +
      '<div class="sub">Flag “' + esc(expense.title || expense.category) +
      "” so the group can cross-check it. It stays in the list.</div>" +
      '<label class="field" for="flag-note">What looks wrong? (optional)</label>' +
      '<input id="flag-note" type="text" placeholder="e.g. Amount was ৳450, not ৳540">' +
      '<div class="btn-row" style="margin-top:16px">' +
      '<button type="button" class="btn" data-x="cancel">Cancel</button>' +
      '<button type="button" class="btn btn-primary" data-x="ok">Flag it</button></div>',
      function (root, close) {
        root.querySelector('[data-x="cancel"]').addEventListener("click", close);
        root.querySelector('[data-x="ok"]').addEventListener("click", function () {
          var m = me();
          expense.flagged = {
            byUid: TourStore.uid, byMemberId: m.id, byName: m.name,
            note: root.querySelector("#flag-note").value.trim(),
            at: TourStore.nowIso(),
          };
          // Flagging is not an edit of the money; keep original editor.
          TourStore.save("expenses", expense);
          log("flag", "Flagged “" + (expense.title || expense.category) + "” for checking");
          close();
          toast("Flagged for checking");
        });
      }
    );
  }

  /* ---------------- contributions ---------------- */
  function openContributionForm(existing) {
    var t = tour(); var m = me();
    if (t.ended && !existing) { toast("Trip ended. Admin can reopen it."); return; }
    var group = activeMembers(t.id);
    var c = existing || {
      id: TourStore.newId(), tourId: t.id, memberId: m.id,
      amount: "", date: today(), note: "",
    };
    var editable = !existing || canEdit(c);
    openSheet(
      "<h2>" + (existing ? "Advance contribution" : "Add advance") + "</h2>" +
      '<div class="sub">Money given into the shared Tour Wallet.</div>' +
      '<div class="amount-input-wrap"><span class="taka">৳</span>' +
      '<input class="amount-input" id="c-amount" type="number" inputmode="decimal" min="0" step="any" ' +
      'placeholder="0" value="' + esc(c.amount || "") + '"></div>' +
      '<label class="field" for="c-member">Given by</label>' +
      '<select id="c-member">' + group.map(function (member) {
        return '<option value="' + esc(member.id) + '"' +
          (c.memberId === member.id ? " selected" : "") + ">" +
          esc(member.name) + (member.id === m.id ? " (me)" : "") + "</option>";
      }).join("") + "</select>" +
      '<label class="field" for="c-date">Date</label>' +
      '<input id="c-date" type="date" value="' + esc(c.date || today()) + '">' +
      '<label class="field" for="c-note">Note</label>' +
      '<input id="c-note" type="text" placeholder="e.g. Cash advance" value="' + esc(c.note || "") + '">' +
      '<div class="btn-row" style="margin-top:18px">' +
      (existing && editable && !t.ended
        ? '<button type="button" class="btn btn-danger" id="c-delete">Delete</button>' : "") +
      (editable && !t.ended
        ? '<button type="button" class="btn btn-primary" id="c-save" style="flex:2">Save advance</button>'
        : '<button type="button" class="btn" data-x="close" style="flex:2">Close</button>') +
      "</div>",
      function (root, close) {
        if (!existing) setTimeout(function () {
          root.querySelector("#c-amount").focus();
        }, 60);
        var closeBtn = root.querySelector('[data-x="close"]');
        if (closeBtn) closeBtn.addEventListener("click", close);
        var del = root.querySelector("#c-delete");
        if (del) del.addEventListener("click", function () {
          var snapshot = JSON.parse(JSON.stringify(c));
          TourStore.remove("contributions", c.id);
          log("contribution", "Deleted advance " + fmt(c.amount) + " from " + memberName(c.memberId));
          close();
          toast("Advance deleted", function () { TourStore.save("contributions", snapshot); });
        });
        var save = root.querySelector("#c-save");
        if (save) save.addEventListener("click", function () {
          var amount = Number(root.querySelector("#c-amount").value);
          if (!amount || amount <= 0) { toast("Enter an amount first"); return; }
          var saved = stamp(Object.assign({}, c, {
            memberId: root.querySelector("#c-member").value,
            amount: amount,
            date: root.querySelector("#c-date").value || today(),
            note: root.querySelector("#c-note").value.trim(),
          }));
          TourStore.save("contributions", saved);
          log("contribution", memberName(saved.memberId) + " gave advance " + fmt(amount));
          close();
          toast("Advance saved");
        });
      }
    );
  }

  /* ---------------- create / join tour ---------------- */
  function newInviteCode() {
    var code;
    do {
      code = String(Math.floor(10000 + Math.random() * 90000));
    } while (state().tours.some(function (t) { return t.inviteCode === code; }));
    return code;
  }

  function openCreateTour() {
    openSheet(
      "<h2>Create tour</h2>" +
      '<div class="sub">You are the admin. You’ll get a 5-digit invite code for your group.</div>' +
      '<label class="field" for="t-name">Tour name</label>' +
      '<input id="t-name" type="text" placeholder="e.g. Cox’s Bazar Trip">' +
      '<label class="field" for="t-yourname">Your name</label>' +
      '<input id="t-yourname" type="text" placeholder="e.g. Azmain">' +
      '<label class="field" for="t-destination">Destination</label>' +
      '<input id="t-destination" type="text" placeholder="e.g. Cox’s Bazar">' +
      '<div class="btn-row"><span style="flex:1"><label class="field" for="t-start">Start</label>' +
      '<input id="t-start" type="date"></span>' +
      '<span style="flex:1"><label class="field" for="t-end">End</label>' +
      '<input id="t-end" type="date"></span></div>' +
      '<label class="field" for="t-budget">Expected budget (৳, optional)</label>' +
      '<input id="t-budget" type="number" inputmode="decimal" min="0" placeholder="30000">' +
      '<label class="field" for="t-limit">Member limit (0 = no limit)</label>' +
      '<input id="t-limit" type="number" inputmode="numeric" min="0" max="100" value="0">' +
      '<button type="button" class="btn btn-primary btn-block" id="t-create" style="margin-top:18px">Create tour</button>',
      function (root, close) {
        setTimeout(function () { root.querySelector("#t-name").focus(); }, 60);
        root.querySelector("#t-create").addEventListener("click", function () {
          var name = root.querySelector("#t-name").value.trim();
          var yourName = root.querySelector("#t-yourname").value.trim();
          if (!name) { toast("Give the tour a name"); return; }
          if (!yourName) { toast("Enter your name"); return; }
          var start = root.querySelector("#t-start").value;
          var end = root.querySelector("#t-end").value;
          if (start && end && end < start) { toast("End date is before start date"); return; }
          var memberId = TourStore.mode === "firebase" ? TourStore.uid : TourStore.newId();
          var t = {
            id: TourStore.newId(), name: name,
            destination: root.querySelector("#t-destination").value.trim(),
            startDate: start, endDate: end,
            budget: Number(root.querySelector("#t-budget").value) || 0,
            inviteCode: newInviteCode(), joiningOpen: true,
            memberLimit: Math.max(0, Number(root.querySelector("#t-limit").value) || 0),
            adminUid: TourStore.uid, adminMemberId: memberId,
            ended: false, createdAt: TourStore.nowIso(),
          };
          TourStore.save("tours", t);
          TourStore.save("members", {
            id: memberId, tourId: t.id, name: yourName,
            phone: "", bkash: "", nagad: "", rocket: "",
            uid: TourStore.uid, role: "admin", access: true,
            joinedAt: TourStore.nowIso(),
          });
          TourStore.setMe(t.id, memberId);
          TourStore.setActiveTour(t.id);
          TourStore.watchTour(t.id);
          log("tour", yourName + " created the tour");
          ui.screen = "home";
          close();
          openInviteSheet(t, true);
          render();
        });
      }
    );
  }

  function openInviteSheet(t, justCreated) {
    openSheet(
      "<h2>" + (justCreated ? "Tour created 🎉" : "Invite code") + "</h2>" +
      '<div class="sub">Share this code with your group. They open Tour Ledger, ' +
      "tap “Join with invite code”, and type it. Treat it like a house key.</div>" +
      '<div class="invite-code">' + esc(t.inviteCode) + "</div>" +
      '<div class="btn-row" style="margin-top:14px">' +
      '<button type="button" class="btn" data-action="copy" data-copy="' + esc(t.inviteCode) + '">Copy code</button>' +
      '<button type="button" class="btn btn-primary" data-x="done">Done</button></div>' +
      '<div class="meta" style="margin-top:10px">Joining is ' +
      (t.joiningOpen ? "on" : "off") +
      (t.memberLimit > 0 ? " · limit " + t.memberLimit + " members" : "") +
      ". Admin can change this in More → Members & invite code.</div>",
      function (root, close) {
        root.querySelector('[data-x="done"]').addEventListener("click", close);
      }
    );
  }

  async function joinFlow(code) {
    var t;
    try {
      t = await TourStore.findTourByCode(code);
      TourStore.checkJoinable(t);
    } catch (err) {
      toast(err.message || "Could not join that tour.");
      return;
    }
    var existing = members(t.id).filter(function (m) { return m.access !== false; });
    var unclaimed = existing.filter(function (m) { return !m.uid; });
    openSheet(
      "<h2>Join “" + esc(t.name) + "”</h2>" +
      '<div class="sub">' + esc(t.destination || "") + " · " +
      existing.length + " member" + (existing.length === 1 ? "" : "s") + " so far</div>" +
      (unclaimed.length
        ? '<label class="field">I am already on the list</label><div class="chip-row">' +
          unclaimed.map(function (m) {
            return '<button type="button" class="chip" data-claim="' + esc(m.id) + '">' +
              esc(m.name) + "</button>";
          }).join("") + "</div>"
        : "") +
      '<label class="field" for="j-name">Your name</label>' +
      '<input id="j-name" type="text" placeholder="e.g. Rahim">' +
      '<button type="button" class="btn btn-primary btn-block" id="j-join" style="margin-top:16px">Join tour</button>',
      function (root, close) {
        function finish(member) {
          TourStore.setMe(t.id, member.id);
          TourStore.setActiveTour(t.id);
          TourStore.watchTour(t.id);
          ui.screen = "home";
          close();
          render();
          toast("Welcome to " + t.name + ", " + member.name);
        }
        root.querySelectorAll("[data-claim]").forEach(function (b) {
          b.addEventListener("click", function () {
            var member = memberById(b.dataset.claim);
            member.uid = TourStore.uid;
            TourStore.save("members", member);
            log("member", member.name + " joined the tour");
            finish(member);
          });
        });
        root.querySelector("#j-join").addEventListener("click", function () {
          var name = root.querySelector("#j-name").value.trim();
          if (!name) { toast("Enter your name"); return; }
          try { TourStore.checkJoinable(t); } catch (err) { toast(err.message); return; }
          var member = {
            id: TourStore.mode === "firebase" ? TourStore.uid : TourStore.newId(),
            tourId: t.id, name: name, phone: "", bkash: "", nagad: "", rocket: "",
            uid: TourStore.uid, role: "member", access: true,
            joinedAt: TourStore.nowIso(),
          };
          TourStore.save("members", member);
          TourStore.setMe(t.id, member.id);
          TourStore.setActiveTour(t.id);
          TourStore.watchTour(t.id);
          log("member", name + " joined the tour");
          finish(member);
        });
      }
    );
  }

  /* ---------------- members & invite ---------------- */
  function memberHasMoney(memberId) {
    var t = tour();
    return tourContributions(t.id).some(function (c) { return c.memberId === memberId; }) ||
      tourExpenses(t.id).some(function (e) {
        return e.payerMemberId === memberId || e.ownerMemberId === memberId ||
          (e.participants || []).indexOf(memberId) !== -1;
      });
  }

  function openMembers() {
    var t = tour(); var admin = isAdmin();
    var list = members(t.id);
    openSheet(
      "<h2>Members & invite code</h2>" +
      '<div class="invite-code">' + esc(t.inviteCode) + "</div>" +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button type="button" class="btn" data-action="copy" data-copy="' + esc(t.inviteCode) + '">Copy code</button>' +
      (admin ? '<button type="button" class="btn" id="m-regen">New code</button>' : "") +
      "</div>" +
      (admin
        ? '<div class="switch-row"><span><strong>Joining open</strong>' +
          '<div class="meta">Turn off once everyone is in</div></span>' +
          '<span class="switch"><input type="checkbox" id="m-joining"' +
          (t.joiningOpen ? " checked" : "") + '><span class="track"></span></span></div>' +
          '<label class="field" for="m-limit">Member limit (0 = no limit)</label>' +
          '<div class="btn-row"><input id="m-limit" type="number" inputmode="numeric" min="0" max="100" value="' +
          esc(t.memberLimit || 0) + '" style="flex:1">' +
          '<button type="button" class="btn" id="m-limit-save">Set limit</button></div>' +
          '<div class="meta">Joining turns off automatically when the limit is reached.</div>'
        : '<div class="meta" style="margin-top:10px">Joining is ' +
          (t.joiningOpen ? "open" : "off") +
          (t.memberLimit > 0 ? " · limit " + t.memberLimit : "") + ".</div>") +
      '<div class="section-title">Members (' + list.length + ")</div>" +
      '<ul class="list">' + list.map(function (member) {
        return '<li><button type="button" class="row" data-member="' + esc(member.id) + '">' +
          '<span class="avatar">' + esc(initials(member.name)) + "</span>" +
          '<span class="grow"><span class="title">' + esc(member.name) +
          (member.role === "admin" ? ' <span class="badge">Admin</span>' : "") +
          (member.access === false ? ' <span class="badge grey">Access removed</span>' : "") +
          '</span><div class="meta">' +
          esc(member.bkash ? "bKash " + member.bkash : member.phone || "No payment number") +
          '</div></span><span class="chev">›</span></button></li>';
      }).join("") + "</ul>" +
      (admin
        ? '<button type="button" class="btn btn-block" id="m-add" style="margin-top:12px">+ Add member by name</button>' +
          '<div class="meta" style="margin-top:8px">Added members can claim their name when they join with the code.</div>'
        : ""),
      function (root, close) {
        root.querySelectorAll("[data-member]").forEach(function (b) {
          b.addEventListener("click", function () {
            openMemberForm(memberById(b.dataset.member));
          });
        });
        var regen = root.querySelector("#m-regen");
        if (regen) regen.addEventListener("click", function () {
          t.inviteCode = newInviteCode();
          TourStore.save("tours", t);
          log("tour", "Admin generated a new invite code");
          close(); openMembers(); toast("New invite code: " + t.inviteCode);
        });
        var joining = root.querySelector("#m-joining");
        if (joining) joining.addEventListener("change", function () {
          t.joiningOpen = joining.checked;
          TourStore.save("tours", t);
          log("tour", "Admin turned joining " + (t.joiningOpen ? "on" : "off"));
          toast("Joining " + (t.joiningOpen ? "on" : "off"));
        });
        var limitSave = root.querySelector("#m-limit-save");
        if (limitSave) limitSave.addEventListener("click", function () {
          t.memberLimit = Math.max(0, Number(root.querySelector("#m-limit").value) || 0);
          if (t.memberLimit > 0 && activeMembers(t.id).length >= t.memberLimit) {
            t.joiningOpen = false;
          }
          TourStore.save("tours", t);
          log("tour", "Admin set member limit to " + (t.memberLimit || "no limit"));
          close(); openMembers();
          toast(t.memberLimit ? "Limit set: " + t.memberLimit + " members" : "Member limit removed");
        });
        var add = root.querySelector("#m-add");
        if (add) add.addEventListener("click", function () { openMemberForm(null); });
      }
    );
  }

  function openMemberForm(existing) {
    var t = tour(); var m = me(); var admin = isAdmin();
    var member = existing || {
      id: TourStore.newId(), tourId: t.id, name: "", phone: "",
      bkash: "", nagad: "", rocket: "", uid: null, role: "member",
      access: true, joinedAt: TourStore.nowIso(),
    };
    var editable = admin || member.id === m.id;
    openSheet(
      "<h2>" + (existing ? esc(member.name) : "Add member") + "</h2>" +
      (member.role === "admin" ? '<span class="badge">Admin</span>' : "") +
      '<label class="field" for="mb-name">Name</label>' +
      '<input id="mb-name" type="text" value="' + esc(member.name) + '"' + (editable ? "" : " disabled") + ">" +
      '<label class="field" for="mb-phone">Phone (optional)</label>' +
      '<input id="mb-phone" type="tel" value="' + esc(member.phone || "") + '" placeholder="01XXXXXXXXX"' + (editable ? "" : " disabled") + ">" +
      '<label class="field" for="mb-bkash">bKash number (optional)</label>' +
      '<input id="mb-bkash" type="tel" value="' + esc(member.bkash || "") + '" placeholder="01XXXXXXXXX"' + (editable ? "" : " disabled") + ">" +
      '<label class="field" for="mb-nagad">Nagad number (optional)</label>' +
      '<input id="mb-nagad" type="tel" value="' + esc(member.nagad || "") + '" placeholder="01XXXXXXXXX"' + (editable ? "" : " disabled") + ">" +
      '<label class="field" for="mb-rocket">Rocket number (optional)</label>' +
      '<input id="mb-rocket" type="tel" value="' + esc(member.rocket || "") + '" placeholder="01XXXXXXXXX-8"' + (editable ? "" : " disabled") + ">" +
      '<div class="btn-row" style="margin-top:18px">' +
      (existing && admin && member.id !== m.id
        ? '<button type="button" class="btn btn-danger" id="mb-remove">' +
          (member.access === false ? "Restore access" : "Remove") + "</button>" : "") +
      (editable
        ? '<button type="button" class="btn btn-primary" id="mb-save" style="flex:2">Save</button>'
        : '<button type="button" class="btn" data-x="close" style="flex:2">Close</button>') +
      "</div>" +
      (existing && admin && member.id !== m.id
        ? '<div class="meta" style="margin-top:10px">Removing access keeps their money records so settlement stays correct. ' +
          "A member with money activity cannot be fully deleted.</div>"
        : ""),
      function (root, close) {
        var closeBtn = root.querySelector('[data-x="close"]');
        if (closeBtn) closeBtn.addEventListener("click", close);
        var save = root.querySelector("#mb-save");
        if (save) save.addEventListener("click", function () {
          var name = root.querySelector("#mb-name").value.trim();
          if (!name) { toast("Enter a name"); return; }
          var saved = Object.assign({}, member, {
            name: name,
            phone: root.querySelector("#mb-phone").value.trim(),
            bkash: root.querySelector("#mb-bkash").value.trim(),
            nagad: root.querySelector("#mb-nagad").value.trim(),
            rocket: root.querySelector("#mb-rocket").value.trim(),
          });
          TourStore.save("members", saved);
          log("member", (existing ? "Updated member " : "Added member ") + name);
          close(); toast("Member saved");
        });
        var remove = root.querySelector("#mb-remove");
        if (remove) remove.addEventListener("click", function () {
          if (member.access === false) {
            member.access = true;
            TourStore.save("members", member);
            log("member", "Restored access for " + member.name);
            close(); toast("Access restored");
            return;
          }
          if (!memberHasMoney(member.id)) {
            TourStore.remove("members", member.id);
            log("member", "Removed member " + member.name);
            close(); toast("Member removed");
          } else {
            member.access = false;
            TourStore.save("members", member);
            log("member", "Removed access for " + member.name + " (records kept)");
            close();
            toast(member.name + " can no longer access; money records kept");
          }
        });
      }
    );
  }

  /* ---------------- tour settings / activity / backup ---------------- */
  function openTourSettings() {
    var t = tour();
    openSheet(
      "<h2>Tour settings</h2>" +
      '<label class="field" for="s-name">Tour name</label>' +
      '<input id="s-name" type="text" value="' + esc(t.name) + '">' +
      '<label class="field" for="s-destination">Destination</label>' +
      '<input id="s-destination" type="text" value="' + esc(t.destination || "") + '">' +
      '<div class="btn-row"><span style="flex:1"><label class="field" for="s-start">Start</label>' +
      '<input id="s-start" type="date" value="' + esc(t.startDate || "") + '"></span>' +
      '<span style="flex:1"><label class="field" for="s-end">End</label>' +
      '<input id="s-end" type="date" value="' + esc(t.endDate || "") + '"></span></div>' +
      '<label class="field" for="s-budget">Expected budget (৳)</label>' +
      '<input id="s-budget" type="number" inputmode="decimal" min="0" value="' + esc(t.budget || "") + '">' +
      '<label class="field" for="s-limit">Member limit (0 = no limit)</label>' +
      '<input id="s-limit" type="number" inputmode="numeric" min="0" max="100" value="' + esc(t.memberLimit || 0) + '">' +
      '<div class="switch-row"><span><strong>Joining open</strong>' +
      '<div class="meta">Invite code ' + esc(t.inviteCode) + "</div></span>" +
      '<span class="switch"><input type="checkbox" id="s-joining"' +
      (t.joiningOpen ? " checked" : "") + '><span class="track"></span></span></div>' +
      '<button type="button" class="btn btn-primary btn-block" id="s-save" style="margin-top:8px">Save settings</button>' +
      '<button type="button" class="btn btn-danger btn-block" id="s-delete" style="margin-top:10px">Delete this tour</button>',
      function (root, close) {
        root.querySelector("#s-save").addEventListener("click", function () {
          var start = root.querySelector("#s-start").value;
          var end = root.querySelector("#s-end").value;
          if (start && end && end < start) { toast("End date is before start date"); return; }
          Object.assign(t, {
            name: root.querySelector("#s-name").value.trim() || t.name,
            destination: root.querySelector("#s-destination").value.trim(),
            startDate: start, endDate: end,
            budget: Number(root.querySelector("#s-budget").value) || 0,
            memberLimit: Math.max(0, Number(root.querySelector("#s-limit").value) || 0),
            joiningOpen: root.querySelector("#s-joining").checked,
          });
          if (t.memberLimit > 0 && activeMembers(t.id).length >= t.memberLimit) {
            t.joiningOpen = false;
          }
          TourStore.save("tours", t);
          log("tour", "Admin updated tour settings");
          close(); toast("Settings saved");
        });
        root.querySelector("#s-delete").addEventListener("click", function () {
          confirmSheet("Delete this tour?",
            "All members, expenses and settlement for “" + t.name + "” will be deleted. This cannot be undone.",
            "Delete tour", function () {
              ["members", "contributions", "expenses", "activity", "payments"]
                .forEach(function (collection) {
                  state()[collection]
                    .filter(function (x) { return x.tourId === t.id; })
                    .forEach(function (x) { TourStore.remove(collection, x.id); });
                });
              delete state().meByTour[t.id];
              TourStore.remove("tours", t.id);
              state().activeTourId = state().tours[0] ? state().tours[0].id : null;
              ui.screen = "home";
              render();
              toast("Tour deleted");
            }, true);
        });
      }
    );
  }

  function openActivity() {
    var t = tour();
    var items = state().activity.filter(function (a) { return a.tourId === t.id; })
      .sort(function (a, b) { return (b.createdAt || "") < (a.createdAt || "") ? -1 : 1; });
    openSheet(
      "<h2>Activity & cross-check</h2>" +
      '<div class="sub">Who added, edited, flagged or paid what.</div>' +
      (items.length
        ? items.map(function (a) {
            return '<div class="activity-row"><span class="cat-icon">' +
              ({ expense: "🧾", contribution: "👛", member: "👤", flag: "⚑", tour: "🧭", payment: "✅" }[a.type] || "•") +
              '</span><span class="grow"><div>' + esc(a.message) + "</div>" +
              '<div class="meta">' + esc(a.actorName || "") +
              (a.createdAt ? " · " + esc(a.createdAt.slice(0, 16).replace("T", " ")) : "") +
              "</div></span></div>";
          }).join("")
        : '<div class="empty">No activity yet.</div>'),
      function () {}
    );
  }

  function openBackup() {
    var t = tour();
    openSheet(
      "<h2>Backup</h2>" +
      '<div class="sub">Export this tour as a JSON file, or import a backup on this device.</div>' +
      '<button type="button" class="btn btn-primary btn-block" id="b-export">Export backup file</button>' +
      '<label class="field" for="b-import">Import backup</label>' +
      '<input id="b-import" type="file" accept="application/json,.json">' +
      '<div class="meta" style="margin-top:10px">Import replaces the tour with the same ID on this device' +
      (TourStore.mode === "firebase" ? " and syncs it to the group" : "") + ".</div>",
      function (root, close) {
        root.querySelector("#b-export").addEventListener("click", function () {
          var data = {
            app: "Tour Ledger", version: VERSION, exportedAt: TourStore.nowIso(),
            tour: t,
            members: members(t.id),
            contributions: tourContributions(t.id),
            expenses: tourExpenses(t.id),
            activity: state().activity.filter(function (a) { return a.tourId === t.id; }),
            payments: state().payments.filter(function (p) { return p.tourId === t.id; }),
          };
          var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
          var a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "tour-ledger-" + t.name.replace(/[^\w-]+/g, "-") + ".json";
          a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
          toast("Backup downloaded");
        });
        root.querySelector("#b-import").addEventListener("change", function (ev) {
          var file = ev.target.files[0];
          if (!file) return;
          file.text().then(function (text) {
            var data = JSON.parse(text);
            if (!data.tour || !data.tour.id) throw new Error("bad file");
            TourStore.save("tours", data.tour);
            ["members", "contributions", "expenses", "activity", "payments"]
              .forEach(function (collection) {
                (data[collection] || []).forEach(function (item) {
                  TourStore.save(collection, item);
                });
              });
            TourStore.setActiveTour(data.tour.id);
            close();
            toast("Backup imported");
          }).catch(function () { toast("That file is not a Tour Ledger backup"); });
        });
      }
    );
  }

  function openSwitchTour() {
    openSheet(
      "<h2>My tours</h2>" +
      '<ul class="list">' + state().tours.map(function (t) {
        return '<li><button type="button" class="row" data-switch="' + esc(t.id) + '">' +
          '<span class="grow"><span class="title">' + esc(t.name) + "</span>" +
          '<div class="meta">' + esc(t.destination || "") + " · code " + esc(t.inviteCode) +
          (t.ended ? " · ended" : "") + "</div></span>" +
          (t.id === state().activeTourId ? '<span class="badge">Current</span>' : '<span class="chev">›</span>') +
          "</button></li>";
      }).join("") + "</ul>" +
      '<div class="btn-row" style="margin-top:14px">' +
      '<button type="button" class="btn" id="sw-create">Create tour</button>' +
      '<button type="button" class="btn" id="sw-join">Join with code</button></div>',
      function (root, close) {
        root.querySelectorAll("[data-switch]").forEach(function (b) {
          b.addEventListener("click", function () {
            TourStore.setActiveTour(b.dataset.switch);
            ui.screen = "home";
            close();
            if (!me()) {
              toast("Pick who you are in this tour");
              joinFlow(tour().inviteCode);
            } else render();
          });
        });
        root.querySelector("#sw-create").addEventListener("click", openCreateTour);
        root.querySelector("#sw-join").addEventListener("click", function () {
          close();
          ui.screen = "home";
          state().activeTourId = null;
          render();
        });
      }
    );
  }

  function openPreviewAs() {
    var t = tour();
    openSheet(
      "<h2>Preview as member</h2>" +
      '<div class="sub">Local demo only. See the app exactly as another member sees it, including permissions.</div>' +
      '<ul class="list">' + members(t.id).map(function (member) {
        return '<li><button type="button" class="row" data-preview="' + esc(member.id) + '">' +
          '<span class="avatar">' + esc(initials(member.name)) + "</span>" +
          '<span class="grow"><span class="title">' + esc(member.name) + "</span>" +
          '<div class="meta">' + (member.role === "admin" ? "Admin" : "Member") +
          '</div></span><span class="chev">›</span></button></li>';
      }).join("") + "</ul>",
      function (root, close) {
        root.querySelectorAll("[data-preview]").forEach(function (b) {
          b.addEventListener("click", function () {
            TourStore.setMe(t.id, b.dataset.preview);
            close();
            render();
            toast("Now viewing as " + memberName(b.dataset.preview));
          });
        });
      }
    );
  }

  /* ---------------- sample tour ---------------- */
  function seedSample() {
    var existing = state().tours.find(function (t) { return t.sample; });
    if (existing) {
      TourStore.setActiveTour(existing.id);
      ui.screen = "home";
      render();
      return existing;
    }
    var names = ["Azmain", "Rahim", "Karim", "Sakib"];
    var memberIds = names.map(function () { return TourStore.newId(); });
    var t = {
      id: TourStore.newId(), name: "Cox’s Bazar Trip", destination: "Cox’s Bazar",
      startDate: today(), endDate: today(), budget: 30000,
      inviteCode: newInviteCode(), joiningOpen: true, memberLimit: 4,
      adminUid: TourStore.uid, adminMemberId: memberIds[0],
      ended: false, sample: true, createdAt: TourStore.nowIso(),
    };
    TourStore.save("tours", t);
    names.forEach(function (name, i) {
      TourStore.save("members", {
        id: memberIds[i], tourId: t.id, name: name,
        phone: "01" + (700000000 + i * 11111111),
        bkash: i < 2 ? "01" + (700000000 + i * 11111111) : "",
        nagad: "", rocket: "",
        uid: i === 0 ? TourStore.uid : null,
        role: i === 0 ? "admin" : "member", access: true,
        joinedAt: TourStore.nowIso(),
      });
    });
    TourStore.setMe(t.id, memberIds[0]);
    TourStore.setActiveTour(t.id);
    function contrib(i, amount, note) {
      TourStore.save("contributions", stamp({
        id: TourStore.newId(), tourId: t.id, memberId: memberIds[i],
        amount: amount, date: today(), note: note,
      }));
    }
    contrib(0, 6000, "Cash advance");
    contrib(1, 6000, "bKash advance");
    contrib(2, 5000, "Cash advance");
    contrib(3, 4000, "Partial — rest later");
    function expense(title, amount, category, payer, participants, kind, customSplit) {
      var e = stamp({
        id: TourStore.newId(), tourId: t.id, title: title, amount: amount,
        category: category, kind: kind || "group",
        payerType: payer === "wallet" ? "wallet" : "member",
        payerMemberId: payer === "wallet" ? null : memberIds[payer],
        ownerMemberId: kind === "personal" ? memberIds[payer] : null,
        participants: participants.map(function (i) { return memberIds[i]; }),
        customSplit: customSplit || null,
        date: today(), note: "", flagged: null,
      });
      TourStore.save("expenses", e);
      return e;
    }
    expense("Bus tickets Dhaka → Cox’s Bazar", 6400, "Transport", "wallet", [0, 1, 2, 3]);
    expense("Hotel — 2 rooms, night 1", 7000, "Hotel", "wallet", [0, 1, 2, 3]);
    expense("Lunch at beach restaurant", 2400, "Food", 1, [0, 1, 2, 3]);
    var custom = {};
    custom[memberIds[0]] = 600; custom[memberIds[1]] = 600;
    custom[memberIds[2]] = 300; custom[memberIds[3]] = 300;
    expense("Boat ride (custom split)", 1800, "Tickets", "wallet", [0, 1, 2, 3], "group", custom);
    expense("Biscuit & juice", 120, "Tea & Snacks", 2, [2], "personal");
    var flagged = expense("Dinner", 2100, "Food", 0, [0, 1, 2]);
    flagged.flagged = {
      byUid: TourStore.uid, byMemberId: memberIds[1], byName: "Rahim",
      note: "Sakib was not at dinner — check split", at: TourStore.nowIso(),
    };
    TourStore.save("expenses", flagged);
    log("tour", "Sample tour created for preview");
    ui.screen = "home";
    render();
    return t;
  }

  /* ---------------- global actions ---------------- */
  function copyText(text) {
    function done() { toast("Copied: " + text); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () {
        fallbackCopy(text); done();
      });
    } else {
      fallbackCopy(text); done();
    }
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove();
  }

  document.addEventListener("click", function (ev) {
    var el = ev.target.closest("[data-action]");
    if (!el) return;
    var action = el.dataset.action;
    var t = tour();

    if (action === "goto") { ui.screen = el.dataset.screen; render(); }
    else if (action === "create-tour") openCreateTour();
    else if (action === "join-tour") {
      var input = document.getElementById("join-code");
      joinFlow(input ? input.value : "");
    }
    else if (action === "sample-tour") seedSample();
    else if (action === "google-signin") googleSignIn();
    else if (action === "google-signout") googleSignOut();
    else if (action === "open-tour") {
      TourStore.setActiveTour(el.dataset.id);
      if (!me()) joinFlow(tour().inviteCode);
      else { ui.screen = "home"; render(); }
    }
    else if (action === "add-expense") openExpenseForm(null);
    else if (action === "open-expense") {
      var e = state().expenses.find(function (x) { return x.id === el.dataset.id; });
      if (e) openExpenseForm(e);
    }
    else if (action === "add-contribution") openContributionForm(null);
    else if (action === "open-contribution") {
      var c = state().contributions.find(function (x) { return x.id === el.dataset.id; });
      if (c) openContributionForm(c);
    }
    else if (action === "filter") { ui.expenseFilter = el.dataset.filter; renderExpenses(); }
    else if (action === "copy") copyText(el.dataset.copy);
    else if (action === "members") openMembers();
    else if (action === "activity") openActivity();
    else if (action === "my-profile") openMemberForm(me());
    else if (action === "tour-settings") openTourSettings();
    else if (action === "switch-tour") openSwitchTour();
    else if (action === "backup") openBackup();
    else if (action === "preview-as") openPreviewAs();
    else if (action === "toggle-paid") {
      var from = el.dataset.from, to = el.dataset.to;
      var amount = Number(el.dataset.amount);
      var rec = paymentRecord(from, to);
      if (rec && rec.paid) {
        rec.paid = false; rec.paidAt = null;
        stamp(rec);
        TourStore.save("payments", rec);
        log("payment", "Undid paid mark: " + memberName(from) + " → " + memberName(to));
        toast("Paid mark removed");
      } else {
        var payment = stamp(rec || {
          id: TourStore.newId(), tourId: t.id, from: from, to: to,
        });
        payment.amount = amount;
        payment.paid = true;
        payment.paidAt = TourStore.nowIso();
        TourStore.save("payments", payment);
        log("payment", memberName(from) + " paid " + fmt(amount) + " to " + memberName(to));
        toast("Marked paid");
      }
      render();
    }
    else if (action === "end-trip") {
      confirmSheet("Mark trip ended?",
        "Editing locks and settlement becomes final. You can reopen later if a mistake is found.",
        "Mark ended", function () {
          t.ended = true;
          TourStore.save("tours", t);
          log("tour", "Admin marked the trip ended");
          render();
          toast("Trip ended — settlement is final");
        });
    }
    else if (action === "reopen-trip") {
      t.ended = false;
      TourStore.save("tours", t);
      log("tour", "Admin reopened the trip");
      render();
      toast("Trip reopened");
    }
  });

  $nav.querySelectorAll(".nav-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      ui.screen = b.dataset.screen;
      render();
      window.scrollTo(0, 0);
    });
  });
  document.getElementById("nav-add").addEventListener("click", function () {
    if (tour() && me()) openExpenseForm(null);
  });

  /* ---------------- boot ---------------- */
  async function boot() {
    await TourStore.init();
    TourStore.onChange(function () {
      // Avoid clobbering an open sheet's inputs on background sync.
      if (!$sheetRoot.innerHTML) render();
    });
    var params = new URLSearchParams(location.search);
    if (params.get("demo") === "1" || params.get("preview") === "1") {
      seedSample();
    }
    var screen = params.get("screen");
    if (["home", "expenses", "settlement", "more"].indexOf(screen) !== -1) {
      ui.screen = screen;
    }
    render();
    if (params.get("add") === "1" && tour() && me()) openExpenseForm(null);
    if (params.get("members") === "1" && tour() && me()) openMembers();
  }
  boot();
})();
