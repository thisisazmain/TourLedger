/**
 * Timeline page — newest-first activity feed.
 */

const tourId = UI.getActiveTourId();
if (!tourId) window.location.href = "/index.html";

render();

function render() {
  const events = Storage.getActivity(tourId);
  const list = document.getElementById("timeline");
  const empty = document.getElementById("empty-tl");
  list.innerHTML = "";
  empty.hidden = events.length > 0;

  events.forEach((ev) => {
    const icon =
      ev.type === "contribution"
        ? "💰"
        : ev.type === "expense"
        ? "🧾"
        : ev.type === "member"
        ? "👤"
        : "ℹ️";
    const li = UI.el(`
      <li>
        <div>${icon} ${UI.escapeHtml(ev.message)}</div>
        <div class="time">${UI.escapeHtml(UI.fmt.relativeTime(ev.timestamp))}</div>
      </li>
    `);
    list.appendChild(li);
  });
}