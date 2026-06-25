/**
 * Shared UI helpers — used by every page so we don't repeat ourselves.
 */

const fmt = {
  /**
   * Format a number as Bangladeshi Taka. We keep it simple:
   *   1234.5 -> "৳1,234.50"
   * No locale package needed.
   */
  money(n) {
    const v = Number(n) || 0;
    const fixed = v.toFixed(2);
    const [whole, frac] = fixed.split(".");
    // Indian/Bangladeshi style grouping with comma every 3 from the right.
    const last3 = whole.slice(-3);
    const rest = whole.slice(0, -3);
    const grouped = rest
      ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3
      : last3;
    return "৳" + grouped + "." + frac;
  },

  date(iso) {
    if (!iso) return "";
    return iso.slice(0, 10);
  },

  relativeTime(iso) {
    if (!iso) return "";
    const then = new Date(iso).getTime();
    const diff = Date.now() - then;
    const m = Math.floor(diff / 60000);
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    const h = Math.floor(m / 60);
    if (h < 24) return h + " h ago";
    const d = Math.floor(h / 24);
    if (d < 7) return d + " d ago";
    return iso.slice(0, 10);
  },
};

function el(html) {
  // Tiny "safe-ish" HTML builder. We never pass user input unescaped here.
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstChild;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toast(message) {
  let node = document.querySelector(".toast");
  if (!node) {
    node = document.createElement("div");
    node.className = "toast";
    document.body.appendChild(node);
  }
  node.textContent = message;
  node.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => node.classList.remove("show"), 1800);
}

async function copyToClipboard(text) {
  if (!text) {
    toast("No number saved for this member yet.");
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied: " + text);
  } catch {
    // Fallback for older browsers / non-secure contexts.
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast("Copied: " + text);
    } catch {
      toast("Copy failed — please copy manually.");
    }
    document.body.removeChild(ta);
  }
}

function memberName(id) {
  const m = Storage.getMember(id);
  return m ? m.name : "Unknown";
}

/**
 * Pick which tour is "active" right now. We store the active tour id in
 * localStorage so any page can resolve it without URL params.
 */
function getActiveTourId() {
  return localStorage.getItem("tourExpenseManager.activeTour");
}
function setActiveTourId(id) {
  if (id) localStorage.setItem("tourExpenseManager.activeTour", id);
  else localStorage.removeItem("tourExpenseManager.activeTour");
}

/**
 * Modal helper. Pass HTML for the body; we wrap it in our standard modal
 * chrome and wire up close behaviour.
 */
function openModal(bodyHtml, onMount) {
  const backdrop = el(`<div class="modal-backdrop"></div>`);
  const modal = el(`<div class="modal" role="dialog"></div>`);
  modal.innerHTML = bodyHtml;
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  function close() {
    backdrop.remove();
    document.removeEventListener("keydown", onEsc);
  }
  function onEsc(e) {
    if (e.key === "Escape") close();
  }
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  document.addEventListener("keydown", onEsc);

  if (typeof onMount === "function") onMount(modal, close);

  return { close, root: backdrop };
}

window.UI = {
  fmt,
  el,
  escapeHtml,
  toast,
  copyToClipboard,
  memberName,
  getActiveTourId,
  setActiveTourId,
  openModal,
};