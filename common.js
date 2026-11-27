// Shared helpers for all pages.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toDate(iso) { return new Date(iso && iso.length === 10 ? iso + "T00:00:00" : iso); }
function fmtDate(iso, long = true) {
  if (!iso) return "";
  return toDate(iso).toLocaleDateString(undefined, long
    ? { weekday: "long", year: "numeric", month: "long", day: "numeric" }
    : { year: "numeric", month: "short", day: "numeric" });
}
function fmtTime(iso) { return iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""; }
function fmtPhone(p) { const d = String(p || ""); return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d; }

function toast(msg, kind = "info") {
  let box = $("#toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
  const t = document.createElement("div");
  t.className = "toast " + kind; t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), 4000);
}

function modeBanner() {
  if (Store.mode() !== "local") return;
  const b = document.createElement("div");
  b.className = "mode-banner";
  b.innerHTML = "<strong>Demo mode</strong> · data is saved in this browser only. Set <code>API_URL</code> in <code>js/config.js</code> to use Google Sheets.";
  document.body.prepend(b);
}

// PIN gate for scanner/admin pages. Calls onReady(key) once verified.
function requireAdmin(onReady) {
  let saved = null;
  try { saved = sessionStorage.getItem("mf_key"); } catch (e) {}
  const gate = $("#gate");
  const go = key => { gate.hidden = true; $("#app").hidden = false; onReady(key); };
  if (saved) { Store.verifyKey(saved).then(() => go(saved)).catch(() => { gate.hidden = false; }); }
  else gate.hidden = false;
  $("#gate-form").addEventListener("submit", async e => {
    e.preventDefault();
    const key = $("#gate-pin").value.trim();
    const btn = $("#gate-form button"); btn.disabled = true;
    try {
      await Store.verifyKey(key);
      try { sessionStorage.setItem("mf_key", key); } catch (e) {}
      go(key);
    } catch (err) { $("#gate-error").textContent = err.message; }
    finally { btn.disabled = false; }
  });
}

function toCSV(rows, cols) {
  const cell = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [cols.map(c => cell(c.label)).join(","), ...rows.map(r => cols.map(c => cell(r[c.key])).join(","))].join("\r\n");
}
function downloadBlob(filename, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function downloadCSV(filename, rows, cols) {
  downloadBlob(filename, new Blob(["﻿" + toCSV(rows, cols)], { type: "text/csv;charset=utf-8" }));
}

function makeQR(el, text, size = 240) {
  el.innerHTML = "";
  new QRCode(el, { text, width: size, height: size, colorDark: "#000000", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M });
}

// Builds a printable/saveable ticket image with the QR code.
function ticketCanvas(reg, ev) {
  const W = 640, H = 900, PAD = 48;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  const font = (w, s) => `${w} ${s}px "Segoe UI", Inter, Arial, sans-serif`;
  const fit = (text, weight, size, maxW) => { g.font = font(weight, size); while (g.measureText(text).width > maxW && size > 12) { size--; g.font = font(weight, size); } };

  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#1F4D3A"; g.fillRect(0, 0, W, 170);
  g.fillStyle = "#E3C27A"; g.textAlign = "center";
  g.font = font(600, 18); g.fillText((APP_CONFIG.ORG_NAME + " · " + APP_CONFIG.PROGRAM_NAME).toUpperCase(), W / 2, 62);
  g.fillStyle = "#ffffff"; fit(ev.name, 700, 32, W - PAD * 2); g.fillText(ev.name, W / 2, 108);
  g.font = font(400, 18); g.fillStyle = "#D7E4DC";
  g.fillText([fmtDate(ev.date, false), ev.time, ev.venue].filter(Boolean).join("  ·  "), W / 2, 142);

  const tmp = document.createElement("div");
  new QRCode(tmp, { text: reg.id, width: 420, height: 420, correctLevel: QRCode.CorrectLevel.M });
  const qr = tmp.querySelector("canvas");
  g.drawImage(qr, (W - 420) / 2, 210, 420, 420);

  g.fillStyle = "#18231E"; fit(reg.fullName, 700, 34, W - PAD * 2); g.fillText(reg.fullName, W / 2, 690);
  g.font = font(600, 28); g.fillStyle = "#1F4D3A"; g.fillText(reg.id, W / 2, 735);
  g.strokeStyle = "#DCE2DD"; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(PAD, 785); g.lineTo(W - PAD, 785); g.stroke();
  g.font = font(400, 19); g.fillStyle = "#5B6862";
  g.fillText("Show this QR code at the check-in table.", W / 2, 830);
  g.fillText("Keep it — it works for every fellowship.", W / 2, 858);
  return cv;
}
function downloadTicket(reg, ev) {
  ticketCanvas(reg, ev).toBlob(b => downloadBlob(`QR-${reg.id}-${reg.lastName || "ticket"}.png`, b), "image/png");
}
