// Data layer. Uses Google Sheets (via Apps Script) when APP_CONFIG.API_URL is set,
// otherwise falls back to browser localStorage (demo mode).
(function () {
  const C = window.APP_CONFIG;
  const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O/1/I

  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  };

  function newId(existing) {
    let id;
    do {
      const a = new Uint32Array(6);
      crypto.getRandomValues(a);
      id = C.ID_PREFIX + "-" + Array.from(a, n => ALPHABET[n % ALPHABET.length]).join("");
    } while (existing && existing.has(id));
    return id;
  }
  function normPhone(p) { return String(p || "").replace(/\D/g, "").slice(-10); }
  function fullName(r) {
    const mi = (r.mi || "").trim().replace(/\.$/, "");
    return `${r.lastName.trim()}, ${r.firstName.trim()}${mi ? " " + mi + "." : ""}`;
  }
  // Accepts a scanned QR payload, a typed ID, or a cellphone number.
  function resolve(code, regs) {
    const raw = String(code || "").trim().toUpperCase();
    const m = raw.match(new RegExp(C.ID_PREFIX + "-[0-9A-Z]{6}"));
    if (m) return regs.find(r => r.id === m[0]) || null;
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 10) return regs.find(r => r.cellphone === digits.slice(-10)) || null;
    return null;
  }

  // ---------------- Demo (localStorage) backend ----------------
  const local = {
    regs() { return LS.get("mf_registrants", []); },
    events() {
      let ev = LS.get("mf_events", null);
      if (!ev) { ev = [C.DEFAULT_EVENT]; LS.set("mf_events", ev); }
      return ev;
    },
    att() { return LS.get("mf_attendance", []); },
    key(k) { if (String(k) !== String(C.LOCAL_ADMIN_PIN)) throw new Error("Incorrect PIN."); },

    async register(r) {
      const regs = this.regs();
      const phone = normPhone(r.cellphone);
      const existing = regs.find(x => x.cellphone === phone);
      if (existing) return { ok: true, registrant: existing, existing: true };
      const rec = { ...r, cellphone: phone, id: newId(new Set(regs.map(x => x.id))),
        fullName: fullName(r), timestamp: new Date().toISOString() };
      regs.push(rec); LS.set("mf_registrants", regs);
      return { ok: true, registrant: rec, existing: false };
    },
    async findMine(phone, birthdate) {
      const p = normPhone(phone);
      const r = this.regs().find(x => x.cellphone === p && x.birthdate === birthdate);
      if (!r) throw new Error("No registration matches that cellphone number and birthdate.");
      return { ok: true, registrant: r };
    },
    async verifyKey(k) { this.key(k); return { ok: true }; },
    async listEvents(k) { this.key(k); return { ok: true, events: this.events() }; },
    async addEvent(k, ev) {
      this.key(k);
      const events = this.events();
      const rec = { id: "EV-" + ev.date + "-" + newId().slice(-3), name: ev.name, date: ev.date, time: ev.time || "", venue: ev.venue || "" };
      events.push(rec); LS.set("mf_events", events);
      return { ok: true, event: rec };
    },
    async checkin(k, eventId, code, by) {
      this.key(k);
      const reg = resolve(code, this.regs());
      if (!reg) return { ok: true, status: "not_found", code };
      const att = this.att();
      const ex = att.find(a => a.eventId === eventId && a.registrantId === reg.id);
      if (ex) return { ok: true, status: "already", registrant: reg, time: ex.timestamp };
      const rec = { timestamp: new Date().toISOString(), eventId, registrantId: reg.id, fullName: reg.fullName, scannedBy: by || "" };
      att.push(rec); LS.set("mf_attendance", att);
      return { ok: true, status: "checked_in", registrant: reg, time: rec.timestamp };
    },
    async listRegistrants(k) { this.key(k); return { ok: true, registrants: this.regs() }; },
    async listAttendance(k, eventId) {
      this.key(k);
      const byId = Object.fromEntries(this.regs().map(r => [r.id, r]));
      const rows = this.att().filter(a => a.eventId === eventId).map(a => {
        const r = byId[a.registrantId] || {};
        return { ...a, firstTime: r.firstTime || "", cellphone: r.cellphone || "", growthGroup: r.growthGroup || "" };
      });
      return { ok: true, attendance: rows };
    }
  };

  // ---------------- Google Sheets backend ----------------
  async function api(action, payload) {
    // text/plain body avoids a CORS preflight, which Apps Script does not support.
    const res = await fetch(C.API_URL, { method: "POST", body: JSON.stringify({ action, ...payload }) });
    if (!res.ok) throw new Error("Server error (" + res.status + "). Try again.");
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Request failed.");
    return data;
  }
  const remote = {
    register: r => api("register", { registrant: r }),
    findMine: (phone, birthdate) => api("findMine", { phone, birthdate }),
    verifyKey: k => api("verifyKey", { key: k }),
    listEvents: k => api("listEvents", { key: k }),
    addEvent: (k, ev) => api("addEvent", { key: k, event: ev }),
    checkin: (k, eventId, code, by) => api("checkin", { key: k, eventId, code, by }),
    listRegistrants: k => api("listRegistrants", { key: k }),
    listAttendance: (k, eventId) => api("listAttendance", { key: k, eventId })
  };

  const impl = C.API_URL ? remote : local;
  window.Store = {
    mode: () => (C.API_URL ? "sheets" : "local"),
    normPhone,
    register: r => impl.register(r),
    findMine: (p, b) => impl.findMine(p, b),
    verifyKey: k => impl.verifyKey(k),
    listEvents: k => impl.listEvents(k),
    addEvent: (k, ev) => impl.addEvent(k, ev),
    checkin: (k, e, c, by) => impl.checkin(k, e, c, by),
    listRegistrants: k => impl.listRegistrants(k),
    listAttendance: (k, e) => impl.listAttendance(k, e)
  };
})();
