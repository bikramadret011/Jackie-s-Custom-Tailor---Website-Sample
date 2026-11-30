/* Jackie's Custom Tailor — site behaviour: menu, lead tracking (GA4 / Google Ads), consent, enquiry form.
   To switch on analytics, set GA4_ID (and optionally ADS_ID + ADS_LEAD_LABEL) below. Nothing loads until a visitor accepts. */
(function () {
  "use strict";
  var CONFIG = {
    GA4_ID: "",            // e.g. "G-XXXXXXXXXX"
    ADS_ID: "",            // e.g. "AW-XXXXXXXXX"
    ADS_LEAD_LABEL: "",    // conversion label for leads (WhatsApp, call, form)
    WHATSAPP: "16463917731",
    EMAIL: "info@jackiestailor.com"
  };

  // ---- Mobile menu
  var btn = document.querySelector(".menu-btn"), nav = document.getElementById("nav");
  if (btn && nav) {
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  // ---- Remember where the visitor came from (UTM / gclid) for this visit
  var store = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
                set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  try {
    var q = new URLSearchParams(location.search);
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "gclid"].forEach(function (k) {
      if (q.get(k)) store.set(k, q.get(k));
    });
  } catch (e) {}
  function sourceTag() {
    var s = store.get("utm_source") || (store.get("gclid") ? "google-ads" : "");
    var c = store.get("utm_campaign");
    return s ? " [ref: " + s + (c ? " / " + c : "") + "]" : "";
  }

  // ---- Analytics (consent-gated)
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  var CONSENT_KEY = "jackies_consent";
  function getConsent() { try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; } }
  function setConsent(v) { try { localStorage.setItem(CONSENT_KEY, v); } catch (e) {} }

  function loadTags() {
    var id = CONFIG.GA4_ID || CONFIG.ADS_ID;
    if (!id || window.__tagsLoaded) return;
    window.__tagsLoaded = true;
    var s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.appendChild(s);
    gtag("js", new Date());
    if (CONFIG.GA4_ID) gtag("config", CONFIG.GA4_ID);
    if (CONFIG.ADS_ID) gtag("config", CONFIG.ADS_ID);
  }
  gtag("consent", "default", { ad_storage: "denied", analytics_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });

  var banner = document.querySelector(".consent");
  if (CONFIG.GA4_ID || CONFIG.ADS_ID) {
    var c = getConsent();
    if (c === "granted") { grant(); }
    else if (!c && banner) { banner.classList.add("show"); }
  }
  function grant() {
    gtag("consent", "update", { ad_storage: "granted", analytics_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" });
    loadTags();
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-consent]");
    if (!a) return;
    var v = a.getAttribute("data-consent");
    setConsent(v);
    if (v === "granted") grant();
    if (banner) banner.classList.remove("show");
  });

  function track(name, params) {
    params = params || {};
    params.page_path = location.pathname;
    gtag("event", name, params);
    if (CONFIG.ADS_ID && CONFIG.ADS_LEAD_LABEL && /^(contact_|generate_lead)/.test(name)) {
      gtag("event", "conversion", { send_to: CONFIG.ADS_ID + "/" + CONFIG.ADS_LEAD_LABEL });
    }
  }
  window.jackiesTrack = track;

  // Every tap on a call / WhatsApp / email / map link is a lead signal
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href") || "";
    var where = a.getAttribute("data-where") || "";
    if (h.indexOf("wa.me") > -1) {
      // add a friendly opening line + ad source so the shop knows where the lead came from
      if (!/[?&]text=/.test(h)) {
        a.href = h + "?text=" + encodeURIComponent("Hello Jackie's, I'd like to ask about a fitting." + sourceTag());
      }
      track("contact_whatsapp", { link_location: where });
    } else if (h.indexOf("tel:") === 0) track("contact_call", { link_location: where });
    else if (h.indexOf("mailto:") === 0) track("contact_email", { link_location: where });
    else if (/google\.[a-z.]+\/maps|maps\.app\.goo\.gl/.test(h)) track("get_directions", { link_location: where });
  });

  // ---- Enquiry form → opens WhatsApp (or email) with the details filled in. No server needed.
  var form = document.querySelector("form.lead-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var d = new FormData(form);
      var lines = [
        "Hello Jackie's, I'd like to plan a fitting.",
        "Name: " + (d.get("name") || ""),
        "Email: " + (d.get("email") || ""),
        d.get("phone") ? "Phone/WhatsApp: " + d.get("phone") : "",
        "Interested in: " + (d.get("interest") || ""),
        "In Bangkok: " + (d.get("dates") || ""),
        d.get("message") ? "Message: " + d.get("message") : ""
      ].filter(Boolean).join("\n") + sourceTag();
      var via = (e.submitter && e.submitter.value) || "whatsapp";
      var url = via === "email"
        ? "mailto:" + CONFIG.EMAIL + "?subject=" + encodeURIComponent("Fitting enquiry — " + (d.get("name") || "")) + "&body=" + encodeURIComponent(lines)
        : "https://wa.me/" + CONFIG.WHATSAPP + "?text=" + encodeURIComponent(lines);
      track("generate_lead", { method: via, interest: String(d.get("interest") || "") });
      var status = document.querySelector(".form-status");
      if (status) {
        status.innerHTML = via === "email"
          ? "Your email app should open with your message ready to send. If it doesn't, write to us at <strong>" + CONFIG.EMAIL + "</strong>."
          : "WhatsApp should open with your message ready to send. If it doesn't, message us on <strong>+1 646 391 7731</strong>.";
        status.classList.add("show");
      }
      window.location.href = url;
    });
  }

  // ---- Footer year
  var y = document.querySelector("[data-year]");
  if (y) y.textContent = new Date().getFullYear();
})();
