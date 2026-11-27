// ============================================================
//  App configuration — edit this file to set up your event.
// ============================================================
window.APP_CONFIG = {
  ORG_NAME: "GCF Ortigas",
  PROGRAM_NAME: "Men's Fellowship",

  // Paste your Google Apps Script Web App URL here (ends with /exec).
  // Leave empty to run in DEMO mode (data is saved only in this browser).
  API_URL: "https://script.google.com/macros/s/AKfycbxwUfVcrFIf64WuqyXu9-WSPhh1ArRahMhrLnPxBu9DFMNPJu9SnmIa5rHrzSsPc8Bj5Q/exec",

  // PIN for the scanner/admin pages in DEMO mode only.
  // In Google Sheets mode the PIN is the ADMIN_KEY script property.
  LOCAL_ADMIN_PIN: "1234",

  // Prefix of every registrant ID / QR code, e.g. MF-7K2Q9X
  ID_PREFIX: "MF",

  // Event shown on the registration page and printed on the QR ticket.
  DEFAULT_EVENT: {
    id: "EV-2026-12-06",
    name: "2026 Men's Christmas Fellowship",
    date: "2026-12-06",
    time: "7:30 – 10:20 AM",
    venue: "Fellowship Hall"
  },

  TAGLINE: "Once a month gathering of men for fellowship over food, a time in the Word, prayer and great conversation.",
  PRIVACY_URL: "https://gcf.link/PrivacyPolicy"
};
