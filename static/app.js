/* SevaPath Client Application — Live API + 100% Resilient Local Bundle Fallback */

(function () {
  "use strict";

  const SESSION_KEY = "sevapath_session_v3";

  const QUICK_CATEGORIES = [
    { id: "agriculture_farmers", en: "Farmers & Small Business", hi: "किसान व लघु व्यवसाय", kn: "ರೈತರು ಮತ್ತು ವ್ಯಾಪಾರ" },
    { id: "education", en: "Students & Scholarships", hi: "छात्र एवं छात्रवृत्ति", kn: "ವಿದ್ಯಾರ್ಥಿವೇತನ" },
    { id: "women_family", en: "Women & Family", hi: "महिला व परिवार", kn: "ಮಹಿಳೆ ಮತ್ತು ಕುಟುಂಬ" },
    { id: "healthcare", en: "Healthcare", hi: "स्वास्थ्य सुरक्षा", kn: "ಆರೋಗ್ಯ ರಕ್ಷಣೆ" },
    { id: "early_childhood", en: "0–5 Early Childhood", hi: "0–5 प्रारंभिक बचपन", kn: "0–5 ಬಾಲ್ಯ" },
    { id: "civic_documents", en: "IDs & Certificates (Aadhaar/PAN/DL)", hi: "पहचान व प्रमाणपत्र (आधार/पैन/DL)", kn: "ಗುರುತು ಮತ್ತು ಪ್ರಮಾಣಪತ್ರ" },
    { id: "youth_employment", en: "Jobs & Exams (CDS/UPSC/SSC)", hi: "नौकरी व परीक्षा (CDS/UPSC/SSC)", kn: "ಉದ್ಯೋಗ ಮತ್ತು ಪರೀಕ್ಷೆಗಳು" },
    { id: "senior_pension", en: "Pensions (18–40 & 65+)", hi: "पेंशन (18–40 व 65+)", kn: "ಪಿಂಚಣಿ (18–40 ಮತ್ತು 65+)" },
    { id: "utilities", en: "Electricity Subsidy", hi: "बिजली सब्सिडी", kn: "ವಿದ್ಯುತ್ ಸಹಾಯಧನ" },
    { id: "food_security", en: "Ration Card & Food", hi: "राशन व खाद्य सुरक्षा", kn: "ಪಡಿತರ ಚೀಟಿ" },
    { id: "disability", en: "Disability Support", hi: "दिव्यांग सहायता", kn: "ವಿಕಲಚೇತನ ನೆರವು" }
  ];

  const CATEGORY_LABELS = {
    agriculture_farmers: { en: "Farmers & Small Business", hi: "किसान व व्यवसाय", kn: "ರೈತರು ಮತ್ತು ವ್ಯಾಪಾರ" },
    education: { en: "Students & Scholarships", hi: "छात्रवृत्ति", kn: "ವಿದ್ಯಾರ್ಥಿವೇತನ" },
    women_family: { en: "Women & Family", hi: "महिला व परिवार", kn: "ಮಹಿಳೆ ಮತ್ತು ಕುಟುಂಬ" },
    healthcare: { en: "Healthcare", hi: "स्वास्थ्य", kn: "ಆರೋಗ್ಯ" },
    early_childhood: { en: "Early Childhood", hi: "प्रारंभिक बचपन", kn: "ಬಾಲ್ಯ" },
    civic_documents: { en: "Civic IDs & Docs", hi: "नागरिक पहचान", kn: "ನಾಗರಿಕ ಗುರುತು" },
    youth_employment: { en: "Jobs & Exams", hi: "नौकरी व परीक्षा", kn: "ಉದ್ಯೋಗ ಮತ್ತು ಪರೀಕ್ಷೆ" },
    senior_pension: { en: "Pensions", hi: "पेंशन", kn: "ಪಿಂಚಣಿ" },
    utilities: { en: "Utilities", hi: "बिजली/सुविधा", kn: "ವಿದ್ಯುತ್" },
    food_security: { en: "Food Security", hi: "खाद्य सुरक्षा", kn: "ಆಹಾರ ಭದ್ರತೆ" },
    disability: { en: "Disability Support", hi: "दिव्यांग सहायता", kn: "ವಿಕಲಚೇತನ ನೆರವು" }
  };

  const SAMPLE_PROMPTS = {
    farmer: {
      en: "I am a small farmer and urban street vendor looking for PM-KISAN income support or PM SVANidhi business loan.",
      hi: "मैं एक छोटा किसान और स्ट्रीट वेंडर हूँ, मुझे PM-KISAN या PM SVANidhi ऋण की जानकारी चाहिए।",
      kn: "ನಾನು ಸಣ್ಣ ರೈತ ಮತ್ತು ಬೀದಿ ವ್ಯಾಪಾರಿ, PM-KISAN ಅಥವಾ PM SVANidhi ಮಾಹಿತಿ ಬೇಕು."
    },
    child: {
      en: "I have a 2-year-old daughter and need polio drops, Baal Aadhaar, and Sukanya Samriddhi savings details.",
      hi: "मेरी 2 साल की बेटी है, मुझे पोलियो खुराक, बाल आधार और सुकन्या समृद्धि योजना की जानकारी चाहिए।",
      kn: "ನನಗೆ 2 ವರ್ಷದ ಮಗಳಿದ್ದಾಳೆ, ಪೋಲಿಯೋ ಹನಿ, ಬಾಲ್ ಆಧಾರ್ ಮತ್ತು ಸುಕನ್ಯಾ ಸಮೃದ್ಧಿ ಮಾಹಿತಿ ಬೇಕು."
    },
    teen: {
      en: "I just turned 18 and need a driving licence, PAN card, and Voter ID.",
      hi: "मैं अभी 18 वर्ष का हुआ हूँ और मुझे ड्राइविंग लाइसेंस, पैन कार्ड और वोटर आईडी चाहिए।",
      kn: "ನನಗೆ 18 ವರ್ಷ ತುಂಬಿದೆ, ಡ್ರೈವಿಂಗ್ ಲೈಸೆನ್ಸ್, ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಮತ್ತು ಮತದಾರರ ಚೀಟಿ ಬೇಕು."
    },
    jobs: {
      en: "I am a 22-year-old graduate looking for central government job exams like UPSC CDS, SSC CGL, or UPSC CSE.",
      hi: "मैं 22 वर्षीय स्नातक हूँ और UPSC CDS, SSC CGL या UPSC CSE जैसी केंद्रीय सरकारी परीक्षाओं की जानकारी चाहता हूँ।",
      kn: "ನಾನು 22 ವರ್ಷದ ಪದವೀಧರನಾಗಿದ್ದು UPSC CDS, SSC CGL ಅಥವಾ UPSC CSE ಪರೀಕ್ಷೆಗಳ ಬಗ್ಗೆ ಮಾಹಿತಿ ಬಯಸುತ್ತೇನೆ."
    },
    guarantees: {
      en: "I live in Karnataka and want to check Gruha Lakshmi, Gruha Jyothi, Shakti bus pass, Anna Bhagya, and Yuva Nidhi.",
      hi: "मैं कर्नाटक में रहता हूँ और गृह लक्ष्मी, गृह ज्योति, शक्ति बस, अन्न भाग्य व युवा निधि जानना चाहता हूँ।",
      kn: "ನಾನು ಕರ್ನಾಟಕ ನಿವಾಸಿ, ಗೃಹ ಲಕ್ಷ್ಮಿ, ಗೃಹ ಜ್ಯೋತಿ, ಶಕ್ತಿ ಬಸ್, ಅನ್ನ ಭಾಗ್ಯ ಮತ್ತು ಯುವ ನಿಧಿ ವಿವರ ಬೇಕು."
    },
    vague: {
      en: "I need help",
      hi: "मुझे मदद चाहिए",
      kn: "ನನಗೆ ಸಹಾಯ ಬೇಕು"
    }
  };

  const GUARANTEE_IDS = new Set([
    "gruha-lakshmi",
    "gruha-jyothi",
    "shakti-bus-travel",
    "yuva-nidhi",
    "anna-bhagya-ahara"
  ]);

  const GENERIC_WORDS = new Set([
    "i", "me", "my", "we", "our", "am", "is", "are", "in", "on", "at", "for", "to", "of",
    "and", "or", "the", "a", "an", "need", "want", "looking", "help", "support", "scheme",
    "schemes", "service", "services", "karnataka", "india", "please", "find", "apply", "info"
  ]);

  const AGE_BANDS = {
    "0_5": [0, 5],
    "6_17": [6, 17],
    "18_25": [18, 25],
    "26_59": [26, 59],
    "60_64": [60, 64],
    "65_plus": [65, 120]
  };

  const state = {
    lang: "en",
    jurisdictionId: "karnataka-in",
    activeView: "home",
    selectedSituations: [],
    lastRecommendations: null,
    servicesCache: {},
    allServices: [],
    jurisdictions: [],
    checklist: [],
    checkedDocsByService: {}, // { [serviceId]: { [docKey]: true } }
    modalServiceId: null,
    lastFocusEl: null,
    backendMode: "Live API"
  };

  function t(key) {
    const dict = window.SEVAPATH_I18N[state.lang] || window.SEVAPATH_I18N.en;
    return dict[key] || window.SEVAPATH_I18N.en[key] || key;
  }

  function bi(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return obj[state.lang] || obj.en || "";
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function shortHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (_) {
      return url;
    }
  }

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.checklist)) state.checklist = parsed.checklist;
      if (parsed.checkedDocsByService && typeof parsed.checkedDocsByService === "object") {
        state.checkedDocsByService = parsed.checkedDocsByService;
      }
      if (["en", "hi", "kn"].includes(parsed.lang)) state.lang = parsed.lang;
      if (parsed.jurisdictionId) state.jurisdictionId = parsed.jurisdictionId;
    } catch (_) {}
  }

  function saveSession() {
    try {
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          lang: state.lang,
          jurisdictionId: state.jurisdictionId,
          checklist: state.checklist,
          checkedDocsByService: state.checkedDocsByService
        })
      );
    } catch (_) {}
    updateChecklistBadge();
  }

  function updateChecklistBadge() {
    const badge = document.getElementById("checklistCountBadge");
    if (badge) badge.textContent = String(state.checklist.length);
  }

  function showAlert(message, type = "warning") {
    const el = document.getElementById("globalAlert");
    if (!message) {
      el.className = "alert-banner hidden";
      el.textContent = "";
      return;
    }
    el.className = `alert-banner alert-${type}`;
    el.textContent = message;
  }

  // --- Resilient Local Fallback Engine (guarantees zero connection errors) ---
  function hydrateFromBundle() {
    const bundle = window.SEVAPATH_BUNDLE;
    if (!bundle) return;
    if (Array.isArray(bundle.jurisdictions)) state.jurisdictions = bundle.jurisdictions;
    if (Array.isArray(bundle.services)) {
      state.allServices = bundle.services;
      bundle.services.forEach((s) => {
        state.servicesCache[s.id] = s;
      });
    }
  }

  async function fetchWithFallback(path, options, fallbackFn) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    try {
      const res = await fetch(path, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setFooterMode("Live Local Server");
      return data;
    } catch (_) {
      clearTimeout(timer);
      setFooterMode("Offline Resilient Bundle");
      return fallbackFn();
    }
  }

  function setFooterMode(label) {
    state.backendMode = label;
    const badge = document.getElementById("footerModeBadge");
    if (badge) badge.textContent = `Mode: ${label}`;
  }

  function localSearchServices({ jurisdictionId, q, category, verification, lifeStage, governmentLevel }) {
    const jObj = state.jurisdictions.find((j) => j.id === jurisdictionId);
    const allowed = new Set(
      jObj && Array.isArray(jObj.includeJurisdictions) ? jObj.includeJurisdictions : [jurisdictionId]
    );
    const tokens = (q || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((tok) => tok && !["the", "a", "an", "for", "and", "of", "in"].includes(tok));

    const filtered = state.allServices.filter((svc) => {
      if (!allowed.has(svc.jurisdictionId)) return false;
      if (category && category !== "all") {
        if (category === "karnataka_guarantees") {
          if (!GUARANTEE_IDS.has(svc.id)) return false;
        } else if (svc.category !== category) {
          return false;
        }
      }
      if (verification && verification !== "all") {
        if (verification === "needs_verification") {
          if (!["needs_verification", "verify_current_rules_before_public_display"].includes(svc.verificationStatus)) {
            return false;
          }
        } else if (svc.verificationStatus !== verification) {
          return false;
        }
      }
      if (lifeStage && lifeStage !== "all" && !(svc.lifeStages || []).includes(lifeStage)) {
        return false;
      }
      if (governmentLevel && governmentLevel !== "all") {
        if (governmentLevel === "Central" && svc.governmentLevel !== "Central") return false;
        if (governmentLevel === "Karnataka" && svc.governmentLevel === "Central") return false;
      }
      if (tokens.length) {
        const hay = [
          svc.title && svc.title.en,
          svc.title && svc.title.hi,
          svc.title && svc.title.kn,
          svc.summary && svc.summary.en,
          svc.benefitHighlight && svc.benefitHighlight.en,
          svc.issuingDepartment,
          ...((svc.matchingRules && svc.matchingRules.tags) || [])
        ]
          .join(" ")
          .toLowerCase();
        if (!tokens.some((tok) => hay.includes(tok))) return false;
      }
      return true;
    });

    return { jurisdiction: jObj, total: filtered.length, services: filtered };
  }

  function sanitizeLocalPrivacy(text) {
    if (!text) return { sanitizedText: "", warning: null };
    const hasAadhaar = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text);
    const hasPan = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i.test(text);
    const hasLongNum = /\b\d{9,18}\b/.test(text);
    let clean = text
      .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[REDACTED_ID]")
      .replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi, "[REDACTED_PAN]")
      .replace(/\b\d{9,18}\b/g, "[REDACTED_NUMBER]");
    const warning = hasAadhaar || hasPan || hasLongNum ? t("privacyDesc") : null;
    return { sanitizedText: clean, warning };
  }

  function localRecommend(payload) {
    const jObj = state.jurisdictions.find((j) => j.id === payload.jurisdictionId);
    const priv = sanitizeLocalPrivacy(payload.query || "");
    if (!jObj || jObj.status !== "pilot_active") {
      return {
        status: "unsupported_jurisdiction",
        jurisdiction: jObj || { id: payload.jurisdictionId, name: { en: "Other Region" } },
        privacyWarning: priv.warning,
        message: jObj ? bi(jObj.coverageNote) : "Unsupported jurisdiction.",
        recommendations: []
      };
    }

    const situations = payload.situations || [];
    const profile = payload.profile || {};
    const qLower = priv.sanitizedText.toLowerCase();
    const tokens = qLower.split(/[^a-z0-9]+/).filter((w) => w && !GENERIC_WORDS.has(w) && !w.startsWith("redacted"));

    if (!situations.length && !profile.role && !profile.ageGroup && !profile.householdType && !tokens.length) {
      return {
        status: "needs_clarification",
        privacyWarning: priv.warning,
        message: "We need a little more context before recommending schemes. Pick an option below.",
        followUpQuestions: [
          {
            id: "life_situation",
            prompt: { en: "Which support area or age group fits best?", hi: "कौन सा सहायता क्षेत्र या आयु वर्ग उपयुक्त है?", kn: "ಯಾವ ಸೇವಾ ವಿಭಾಗ ಅಥವಾ ವಯೋಮಾನ ಸೂಕ್ತವಾಗಿದೆ?" },
            options: [
              { label: { en: "Farmers & Street Vendors (PM-KISAN / PM SVANidhi)", hi: "किसान व स्ट्रीट वेंडर", kn: "ರೈತರು ಮತ್ತು ವ್ಯಾಪಾರಿಗಳು" }, situation: "agriculture_farmers", role: "farmer_vendor" },
              { label: { en: "Students & Scholarships (PM-USP / SSP)", hi: "छात्र एवं छात्रवृत्ति", kn: "ವಿದ್ಯಾರ್ಥಿವೇತನ" }, situation: "education", role: "student" },
              { label: { en: "0–5 Childhood (Polio / Sukanya / Baal Aadhaar)", hi: "0–5 शिशु योजनाएं", kn: "0–5 ಬಾಲ್ಯ ಯೋಜನೆಗಳು" }, situation: "early_childhood", ageGroup: "0_5" },
              { label: { en: "Karnataka Guarantees & Household", hi: "कर्नाटक गारंटी योजनाएं", kn: "ಕರ್ನಾಟಕ ಗ್ಯಾರಂಟಿ ಯೋಜನೆಗಳು" }, situation: "women_family", role: "woman_head" }
            ]
          }
        ],
        recommendations: []
      };
    }

    const allowed = new Set(jObj.includeJurisdictions || [payload.jurisdictionId]);
    const results = [];
    state.allServices.forEach((svc) => {
      if (!allowed.has(svc.jurisdictionId)) return;
      let score = 0;
      const reasons = [];
      if (situations.includes(svc.category)) {
        score += 6;
        reasons.push("Matches your selected focus category.");
      }
      const tags = (svc.matchingRules && svc.matchingRules.tags) || [];
      const hitTags = tags.filter((tg) => (tg.includes(" ") ? qLower.includes(tg) : tokens.some((tk) => tk.includes(tg) || tg.includes(tk))));
      if (hitTags.length) {
        score += Math.min(hitTags.length * 3, 9);
        reasons.push(`Matches your query (${hitTags.slice(0, 3).join(", ")}).`);
      }
      if (profile.ageGroup && AGE_BANDS[profile.ageGroup]) {
        const [umin, umax] = AGE_BANDS[profile.ageGroup];
        const smin = (svc.matchingRules && svc.matchingRules.ageMin) ?? 0;
        const smax = (svc.matchingRules && svc.matchingRules.ageMax) ?? 120;
        if (umax < smin || umin > smax) score -= 12;
        else if ((svc.lifeStages || []).includes(profile.ageGroup)) {
          score += 4;
          reasons.push("Fits your selected age bracket.");
        }
      }
      if (score >= 3) {
        results.push({
          service: svc,
          score,
          confidence: score >= 6 ? "strong" : "possible",
          matchReasons: { en: reasons, hi: reasons, kn: reasons },
          missingInformation: { en: [], hi: [], kn: [] }
        });
      }
    });

    results.sort((a, b) => b.score - a.score);
    if (!results.length) {
      return { status: "no_matches", message: t("noMatchTitle"), recommendations: [], privacyWarning: priv.warning };
    }
    return {
      status: "matched",
      privacyWarning: priv.warning,
      message: `Found ${results.length} matching scheme(s) grounded in official sources.`,
      recommendations: results
    };
  }

  // --- Badges & Cards ---
  function verificationBadgeHtml(status) {
    if (status === "verified") {
      return `<span class="badge badge-verified"><span class="status-dot" aria-hidden="true"></span>${escapeHtml(t("verVerified"))}</span>`;
    }
    if (status === "partially_verified") {
      return `<span class="badge badge-partial"><span class="status-dot" aria-hidden="true"></span>${escapeHtml(t("verPartial"))}</span>`;
    }
    return `<span class="badge badge-needs-verification"><span class="status-dot" aria-hidden="true"></span>${escapeHtml(t("verNeeds"))}</span>`;
  }

  function scopeBadgeHtml(svc) {
    const isCentral = svc.governmentLevel === "Central" || svc.jurisdictionId === "india-central";
    return isCentral
      ? `<span class="scope-tag is-central">${escapeHtml(t("scopeCentral"))}</span>`
      : `<span class="scope-tag">${escapeHtml(t("scopeKarnataka"))}</span>`;
  }

  function categoryBadgeHtml(svc) {
    const cat = CATEGORY_LABELS[svc.category];
    const label = cat ? bi(cat) : svc.category;
    return `<span class="badge cat-tag">${escapeHtml(label)}</span>`;
  }

  function portalChipsHtml(svc) {
    const links = svc.officialLinks || [];
    if (!links.length) return "";
    return `
      <div class="portal-chip-row">
        ${links
          .slice(0, 2)
          .map(
            (lnk) => `
          <a class="portal-pill-link" href="${escapeHtml(lnk.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(bi(lnk.label))}">
            <span>${escapeHtml(shortHost(lnk.url))}</span>
            <span aria-hidden="true">↗</span>
          </a>
        `
          )
          .join("")}
      </div>
    `;
  }

  function isInChecklist(serviceId) {
    return state.checklist.some((item) => item.serviceId === serviceId);
  }

  function toggleChecklistService(service) {
    if (!service) return;
    if (isInChecklist(service.id)) {
      state.checklist = state.checklist.filter((item) => item.serviceId !== service.id);
    } else {
      state.checklist.push({
        serviceId: service.id,
        title: service.title,
        benefitHighlight: service.benefitHighlight,
        officialLinks: service.officialLinks || [],
        documents: (service.documents || []).map((d) => ({ id: d.id, name: d.name, notes: d.notes })),
        nextAction: service.nextAction
      });
    }
    saveSession();
  }

  function isDocChecked(serviceId, docId) {
    return Boolean(state.checkedDocsByService[serviceId] && state.checkedDocsByService[serviceId][docId]);
  }

  function setDocChecked(serviceId, docId, checked) {
    state.checkedDocsByService[serviceId] = state.checkedDocsByService[serviceId] || {};
    state.checkedDocsByService[serviceId][docId] = checked;
    saveSession();
  }

  function renderSchemeCardHtml(svc, extra = {}) {
    const saved = isInChecklist(svc.id);
    const dept = svc.issuingDepartment || "";
    const reasons = extra.reasons || [];
    const missing = extra.missing || [];
    const confBadge = extra.confidenceBadge || "";

    return `
      <article class="rec-card">
        <div class="rec-card-header">
          <div class="badge-row">
            ${confBadge}
            ${scopeBadgeHtml(svc)}
            ${categoryBadgeHtml(svc)}
            ${verificationBadgeHtml(svc.verificationStatus)}
          </div>
        </div>

        <h2 class="rec-title">${escapeHtml(bi(svc.title))}</h2>
        ${dept ? `<p class="dept-line">${escapeHtml(dept)}</p>` : ""}
        <p class="muted-text">${escapeHtml(bi(svc.summary))}</p>
        <div class="benefit-pill">${escapeHtml(bi(svc.benefitHighlight))}</div>

        ${portalChipsHtml(svc)}

        ${
          reasons.length
            ? `<div class="reason-box"><strong>${escapeHtml(t("whyApplies"))}</strong><ul>${reasons
                .map((r) => `<li>${escapeHtml(r)}</li>`)
                .join("")}</ul></div>`
            : ""
        }
        ${
          missing.length
            ? `<div class="missing-box"><strong>${escapeHtml(t("missingInfo"))}:</strong> ${missing
                .map((m) => `<div>• ${escapeHtml(m)}</div>`)
                .join("")}</div>`
            : ""
        }

        <div class="rec-actions">
          <button type="button" class="btn btn-primary btn-sm open-detail-btn" data-id="${escapeHtml(svc.id)}">${escapeHtml(t("viewDetails"))}</button>
          <button type="button" class="btn btn-secondary btn-sm toggle-chk-btn" data-id="${escapeHtml(svc.id)}">${escapeHtml(saved ? t("savedChecklist") : t("saveChecklist"))}</button>
        </div>
      </article>
    `;
  }

  // --- Full Scheme Detail Modal ---
  function openSchemeModal(serviceId) {
    const svc = state.servicesCache[serviceId] || state.allServices.find((s) => s.id === serviceId);
    if (!svc) return;

    state.modalServiceId = svc.id;
    state.lastFocusEl = document.activeElement;

    const headerBadges = document.getElementById("modalHeaderBadges");
    headerBadges.innerHTML = `
      ${scopeBadgeHtml(svc)}
      ${categoryBadgeHtml(svc)}
      ${verificationBadgeHtml(svc.verificationStatus)}
      <span class="muted-text" style="font-size:0.78rem;">${escapeHtml(t("verifiedOn"))} <strong>${escapeHtml(svc.lastVerified || "2026-12-04")}</strong></span>
    `;

    const needsRuleWarning =
      svc.verificationStatus === "verify_current_rules_before_public_display" ||
      svc.verificationStatus === "needs_verification";

    const saved = isInChecklist(svc.id);
    const officialList = svc.officialSources && svc.officialSources.length
      ? svc.officialSources.map((s) => ({ title: s.title, url: s.url, organization: s.organization }))
      : (svc.officialLinks || []).map((l) => ({ title: bi(l.label), url: l.url, organization: l.organization }));

    const body = document.getElementById("modalBody");
    body.innerHTML = `
      <div style="margin-bottom:1rem;">
        <h2 id="modalSchemeTitle" class="page-title" style="margin-bottom:0.3rem;">${escapeHtml(bi(svc.title))}</h2>
        <p class="dept-line" style="font-size:0.86rem;"><strong>${escapeHtml(t("issuingDeptLabel"))}</strong> ${escapeHtml(svc.issuingDepartment || "")}</p>
        <div style="margin-top:0.6rem; display:flex; flex-wrap:wrap; gap:0.5rem;">
          <button type="button" class="btn btn-primary btn-sm" id="modalSaveChecklistBtn">
            ${escapeHtml(saved ? t("savedChecklist") : t("saveChecklist"))}
          </button>
        </div>
      </div>

      ${
        needsRuleWarning
          ? `<div class="alert-banner alert-warning" role="note">${escapeHtml(t("verifyNoticeBanner"))}</div>`
          : ""
      }

      <div class="modal-section">
        <h3>${escapeHtml(t("overviewHeading"))}</h3>
        <p style="margin:0 0 0.65rem;">${escapeHtml(bi(svc.summary))}</p>
        <div class="benefit-pill" style="margin:0;">${escapeHtml(bi(svc.benefitHighlight))}</div>
      </div>

      <div class="modal-grid-2">
        <div>
          <div class="modal-section">
            <h3>${escapeHtml(t("eligibilityHeading"))}</h3>
            <ul class="clean-list">
              ${(svc.eligibilityClaims || []).map((c) => `<li>${escapeHtml(bi(c.claim))}</li>`).join("")}
            </ul>
          </div>

          <div class="modal-section">
            <h3>${escapeHtml(t("ageIncomeHeading"))}</h3>
            <p style="margin:0; font-size:0.9rem;">${escapeHtml(bi(svc.ageIncomeRequirements))}</p>
          </div>

          <div class="modal-section">
            <h3>${escapeHtml(t("stepsHeading"))}</h3>
            ${(svc.applicationSteps || [])
              .map(
                (st) => `
              <div class="step-item">
                <strong>${state.lang === "hi" ? `चरण ${st.stepNumber}` : state.lang === "kn" ? `ಹಂತ ${st.stepNumber}` : `Step ${st.stepNumber}`}:</strong>
                ${escapeHtml(bi(st.instruction))}
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        <div>
          <div class="modal-section">
            <h3>${escapeHtml(t("documentsHeading"))}</h3>
            <div>
              ${(svc.documents || [])
                .map((d) => {
                  const checked = isDocChecked(svc.id, d.id);
                  const cbId = `modal_doc_${svc.id}_${d.id}`;
                  return `
                    <div class="check-doc-row ${checked ? "is-checked" : ""}">
                      <input type="checkbox" id="${escapeHtml(cbId)}" data-doc-id="${escapeHtml(d.id)}" ${checked ? "checked" : ""} />
                      <label for="${escapeHtml(cbId)}">
                        <strong>${escapeHtml(bi(d.name))}</strong>
                        ${d.notes && bi(d.notes) ? `<div class="muted-text" style="font-size:0.81rem;">${escapeHtml(bi(d.notes))}</div>` : ""}
                      </label>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>

          <div class="modal-section">
            <h3>${escapeHtml(t("officialLinksHeading"))}</h3>
            <div class="official-links-list">
              ${officialList
                .map(
                  (lnk) => `
                <a class="official-link-card" href="${escapeHtml(lnk.url)}" target="_blank" rel="noopener noreferrer">
                  <div>
                    <div>${escapeHtml(lnk.title)}</div>
                    <div class="muted-text" style="font-size:0.76rem;">${escapeHtml(lnk.organization || "")} • ${escapeHtml(shortHost(lnk.url))}</div>
                  </div>
                  <span aria-hidden="true">↗</span>
                </a>
              `
                )
                .join("")}
            </div>
          </div>

          <div class="modal-section">
            <h3>${escapeHtml(t("nextActionHeading"))}</h3>
            <div class="next-action-box">${escapeHtml(bi(svc.nextAction))}</div>
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener("change", () => {
        setDocChecked(svc.id, cb.getAttribute("data-doc-id"), cb.checked);
        cb.closest(".check-doc-row").classList.toggle("is-checked", cb.checked);
        if (state.activeView === "checklist") renderChecklist();
      });
    });

    document.getElementById("modalSaveChecklistBtn").addEventListener("click", () => {
      toggleChecklistService(svc);
      openSchemeModal(svc.id);
      if (state.activeView === "directory") loadDirectory();
      if (state.activeView === "intake" && state.lastRecommendations) renderRecommendResult(state.lastRecommendations);
      if (state.activeView === "checklist") renderChecklist();
    });

    const modal = document.getElementById("schemeModal");
    modal.classList.remove("hidden");
    document.body.classList.add("modal-open");
    document.getElementById("modalCloseBtn").focus();
  }

  function closeSchemeModal() {
    const modal = document.getElementById("schemeModal");
    if (modal.classList.contains("hidden")) return;
    modal.classList.add("hidden");
    document.body.classList.remove("modal-open");
    state.modalServiceId = null;
    if (state.lastFocusEl && typeof state.lastFocusEl.focus === "function") {
      state.lastFocusEl.focus();
    }
  }

  // --- Views & Navigation ---
  function setView(viewName, skipFocus = false) {
    state.activeView = viewName;
    document.querySelectorAll(".view-section").forEach((el) => el.classList.add("hidden"));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.remove("hidden");

    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-nav") === viewName);
    });

    if (viewName === "directory") loadDirectory();
    else if (viewName === "checklist") renderChecklist();

    if (!skipFocus) {
      const main = document.getElementById("main-content");
      if (main) main.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function setProgressStep(stepNum) {
    [1, 2, 3].forEach((n) => {
      const el = document.getElementById(`progStep${n}`);
      if (!el) return;
      el.classList.remove("is-active", "is-done");
      if (n < stepNum) el.classList.add("is-done");
      if (n === stepNum) el.classList.add("is-active");
    });
  }

  function updateOverviewCounts() {
    const jObj = state.jurisdictions.find((j) => j.id === state.jurisdictionId);
    const allowed = new Set(jObj && jObj.includeJurisdictions ? jObj.includeJurisdictions : [state.jurisdictionId]);
    const active = state.allServices.filter((s) => allowed.has(s.jurisdictionId));

    document.querySelectorAll("[data-count-cat]").forEach((el) => {
      const cat = el.getAttribute("data-count-cat");
      const count =
        cat === "karnataka_guarantees"
          ? active.filter((s) => GUARANTEE_IDS.has(s.id)).length
          : active.filter((s) => s.category === cat).length;
      el.textContent = String(count);
    });

    document.querySelectorAll("[data-count-stage]").forEach((el) => {
      const stage = el.getAttribute("data-count-stage");
      const count = active.filter((s) => (s.lifeStages || []).includes(stage)).length;
      el.textContent = String(count);
    });
  }

  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
    });

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      const active = btn.getAttribute("data-lang") === state.lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    renderQuickSituations();
    updateJurisdictionUI();
    updateOverviewCounts();

    if (state.activeView === "directory") loadDirectory();
    if (state.activeView === "checklist") renderChecklist();
    if (state.lastRecommendations && state.activeView === "intake") renderRecommendResult(state.lastRecommendations);
    if (state.modalServiceId) openSchemeModal(state.modalServiceId);
  }

  function updateJurisdictionUI() {
    const select = document.getElementById("jurisdictionSelect");
    if (select && state.jurisdictions.length) {
      select.innerHTML = "";
      state.jurisdictions.forEach((j) => {
        const opt = document.createElement("option");
        opt.value = j.id;
        opt.textContent = bi(j.name);
        if (j.id === state.jurisdictionId) opt.selected = true;
        select.appendChild(opt);
      });
    }

    const activeJ = state.jurisdictions.find((j) => j.id === state.jurisdictionId);
    const heroLabel = document.getElementById("heroJurisdictionLabel");
    if (heroLabel && activeJ) heroLabel.textContent = bi(activeJ.name);
    if (activeJ && activeJ.status !== "pilot_active") {
      showAlert(bi(activeJ.coverageNote), "warning");
    } else {
      showAlert("");
    }
  }

  function renderQuickSituations() {
    const container = document.getElementById("quickSituationGroup");
    if (!container) return;
    container.innerHTML = "";
    QUICK_CATEGORIES.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "situation-pill";
      const selected = state.selectedSituations.includes(cat.id);
      btn.setAttribute("aria-pressed", selected ? "true" : "false");
      btn.textContent = cat[state.lang] || cat.en;
      btn.addEventListener("click", () => {
        if (state.selectedSituations.includes(cat.id)) {
          state.selectedSituations = state.selectedSituations.filter((id) => id !== cat.id);
        } else {
          state.selectedSituations.push(cat.id);
        }
        renderQuickSituations();
      });
      container.appendChild(btn);
    });
  }

  // --- Guided Finder ---
  async function submitRecommendationRequest(extraOverrides = {}) {
    const queryEl = document.getElementById("situationQuery");
    const roleEl = document.getElementById("profileRole");
    const ageEl = document.getElementById("profileAge");
    const hhEl = document.getElementById("profileHousehold");

    if (extraOverrides.role) roleEl.value = extraOverrides.role;
    if (extraOverrides.ageGroup) ageEl.value = extraOverrides.ageGroup;
    if (extraOverrides.householdType) hhEl.value = extraOverrides.householdType;
    if (extraOverrides.situation && !state.selectedSituations.includes(extraOverrides.situation)) {
      state.selectedSituations.push(extraOverrides.situation);
      renderQuickSituations();
    }

    const payload = {
      jurisdictionId: state.jurisdictionId,
      language: state.lang,
      query: queryEl.value.trim(),
      situations: state.selectedSituations,
      profile: {
        role: roleEl.value,
        ageGroup: ageEl.value,
        householdType: hhEl.value
      }
    };

    const data = await fetchWithFallback(
      "/api/recommend",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      },
      () => localRecommend(payload)
    );

    state.lastRecommendations = data;
    renderRecommendResult(data);
  }

  function renderRecommendResult(data) {
    const area = document.getElementById("intakeResultsArea");
    const blocks = [];

    if (data.privacyWarning) {
      blocks.push(`<div class="alert-banner alert-warning" role="alert">${escapeHtml(data.privacyWarning)}</div>`);
    }

    if (data.status === "needs_clarification") {
      setProgressStep(2);
      const qHtml = (data.followUpQuestions || [])
        .map(
          (q) => `
          <div class="clarify-question">
            <strong>${escapeHtml(bi(q.prompt))}</strong>
            <div class="clarify-options">
              ${q.options
                .map(
                  (opt) => `
                  <button
                    type="button"
                    class="chip-btn clarify-reply-btn"
                    data-situation="${escapeHtml(opt.situation || "")}"
                    data-role="${escapeHtml(opt.role || "")}"
                    data-age="${escapeHtml(opt.ageGroup || "")}"
                    data-hh="${escapeHtml(opt.householdType || "")}"
                  >${escapeHtml(bi(opt.label))}</button>
                `
                )
                .join("")}
            </div>
          </div>
        `
        )
        .join("");

      blocks.push(`
        <div class="card clarify-card">
          <h2 class="card-title">${escapeHtml(t("needMoreInfoTitle"))}</h2>
          <p class="muted-text">${escapeHtml(data.message)}</p>
          ${qHtml}
        </div>
      `);
      area.innerHTML = blocks.join("");

      area.querySelectorAll(".clarify-reply-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          submitRecommendationRequest({
            situation: btn.getAttribute("data-situation") || undefined,
            role: btn.getAttribute("data-role") || undefined,
            ageGroup: btn.getAttribute("data-age") || undefined,
            householdType: btn.getAttribute("data-hh") || undefined
          });
        });
      });
      return;
    }

    if (data.status === "unsupported_jurisdiction") {
      setProgressStep(2);
      const helpline = data.jurisdiction && data.jurisdiction.helplineChannel;
      blocks.push(`
        <div class="card clarify-card">
          <h2 class="card-title">${escapeHtml(bi(data.jurisdiction.name))}</h2>
          <p>${escapeHtml(data.message)}</p>
          ${
            helpline
              ? `<a class="official-link-card" href="${escapeHtml(helpline.url)}" target="_blank" rel="noopener noreferrer">
                  <span>${escapeHtml(helpline.title)} — ${escapeHtml(helpline.organization)}</span>
                  <span>↗</span>
                </a>`
              : ""
          }
        </div>
      `);
      area.innerHTML = blocks.join("");
      return;
    }

    if (data.status === "no_matches") {
      setProgressStep(3);
      blocks.push(`
        <div class="card">
          <h2 class="card-title">${escapeHtml(t("noMatchTitle"))}</h2>
          <p class="muted-text">${escapeHtml(data.message)}</p>
          <div style="margin-top:0.9rem;">
            <button type="button" class="btn btn-secondary" id="goDirFromEmpty">${escapeHtml(t("ctaBrowseDirectory"))}</button>
          </div>
        </div>
      `);
      area.innerHTML = blocks.join("");
      const dirBtn = document.getElementById("goDirFromEmpty");
      if (dirBtn) dirBtn.addEventListener("click", () => setView("directory"));
      return;
    }

    setProgressStep(3);
    blocks.push(`<div class="alert-banner alert-info">${escapeHtml(data.message)}</div>`);

    const cardsHtml = (data.recommendations || [])
      .map((rec) => {
        const svc = rec.service;
        state.servicesCache[svc.id] = svc;
        const confLabel =
          rec.confidence === "strong"
            ? state.lang === "hi" ? "मजबूत मिलान" : state.lang === "kn" ? "ಉತ್ತಮ ಹೊಂದಾಣಿಕೆ" : "Strong match"
            : rec.confidence === "prerequisite"
            ? state.lang === "hi" ? "पहला कदम" : state.lang === "kn" ? "ಪೂರ್ವಭಾವಿ ಹಂತ" : "Prerequisite"
            : state.lang === "hi" ? "संभावित" : state.lang === "kn" ? "ಸಂಭಾವ್ಯ" : "Possible match";
        const confClass = rec.confidence === "strong" ? "badge-strong" : rec.confidence === "prerequisite" ? "badge-partial" : "badge-possible";
        return renderSchemeCardHtml(svc, {
          confidenceBadge: `<span class="badge ${confClass}">${escapeHtml(confLabel)}</span>`,
          reasons: (rec.matchReasons && (rec.matchReasons[state.lang] || rec.matchReasons.en)) || [],
          missing: (rec.missingInformation && (rec.missingInformation[state.lang] || rec.missingInformation.en)) || []
        });
      })
      .join("");

    blocks.push(`<div class="results-stack">${cardsHtml}</div>`);
    area.innerHTML = blocks.join("");

    wireCardButtons(area, () => renderRecommendResult(data));
  }

  function wireCardButtons(root, onChecklistChange) {
    root.querySelectorAll(".open-detail-btn").forEach((btn) => {
      btn.addEventListener("click", () => openSchemeModal(btn.getAttribute("data-id")));
    });
    root.querySelectorAll(".toggle-chk-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const svc = state.servicesCache[id] || state.allServices.find((s) => s.id === id);
        toggleChecklistService(svc);
        onChecklistChange();
      });
    });
  }

  // --- Directory ---
  async function loadDirectory() {
    const grid = document.getElementById("directoryGrid");
    const countTag = document.getElementById("directoryCountTag");
    const q = document.getElementById("directorySearch").value.trim();
    const governmentLevel = document.getElementById("directoryGovLevel").value;
    const category = document.getElementById("directoryCategory").value;
    const lifeStage = document.getElementById("directoryStage").value;
    const verification = document.getElementById("directoryVerification").value;

    const url = `/api/services?jurisdiction=${encodeURIComponent(state.jurisdictionId)}&q=${encodeURIComponent(q)}&governmentLevel=${encodeURIComponent(governmentLevel)}&category=${encodeURIComponent(category)}&lifeStage=${encodeURIComponent(lifeStage)}&verification=${encodeURIComponent(verification)}`;

    const data = await fetchWithFallback(url, {}, () =>
      localSearchServices({ jurisdictionId: state.jurisdictionId, q, category, verification, lifeStage, governmentLevel })
    );

    if (countTag) {
      countTag.textContent = `${data.total} ${state.lang === "hi" ? "योजनाएं" : state.lang === "kn" ? "ಯೋಜನೆಗಳು" : "schemes"}`;
    }

    if (!data.services || !data.services.length) {
      const jNote = data.jurisdiction ? bi(data.jurisdiction.coverageNote) : "";
      grid.innerHTML = `
        <div class="card" style="grid-column:1 / -1;">
          <h2 class="card-title">${escapeHtml(t("noMatchTitle"))}</h2>
          <p class="muted-text">${escapeHtml(jNote)}</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = data.services
      .map((svc) => {
        state.servicesCache[svc.id] = svc;
        return renderSchemeCardHtml(svc);
      })
      .join("");

    wireCardButtons(grid, () => loadDirectory());
  }

  // --- Checklist ---
  function renderChecklist() {
    const body = document.getElementById("checklistBody");
    if (!state.checklist.length) {
      body.innerHTML = `
        <div class="card" style="margin-top:1rem;">
          <h2 class="card-title">${escapeHtml(t("chkEmptyTitle"))}</h2>
          <p class="muted-text">${escapeHtml(t("chkEmptyDesc"))}</p>
          <div style="margin-top:0.9rem; display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="chkFindBtn">${escapeHtml(t("ctaFindServices"))}</button>
            <button type="button" class="btn btn-secondary" id="chkDirBtn">${escapeHtml(t("ctaBrowseDirectory"))}</button>
          </div>
        </div>
      `;
      document.getElementById("chkFindBtn").addEventListener("click", () => setView("intake"));
      document.getElementById("chkDirBtn").addEventListener("click", () => setView("directory"));
      return;
    }

    // Combined unique documents across saved schemes
    const combinedDocs = [];
    const seenDocKeys = new Set();
    state.checklist.forEach((item) => {
      (item.documents || []).forEach((doc) => {
        const label = bi(doc.name).trim();
        const key = label.toLowerCase();
        if (!seenDocKeys.has(key)) {
          seenDocKeys.add(key);
          combinedDocs.push({ serviceId: item.serviceId, docId: doc.id, label, schemeTitle: bi(item.title) });
        }
      });
    });

    const combinedHtml = `
      <section class="card" style="margin-top:1rem;">
        <h2 class="card-title">${escapeHtml(t("combinedDocsHeading"))} (${combinedDocs.length})</h2>
        <div>
          ${combinedDocs
            .map((d, idx) => {
              const checked = isDocChecked(d.serviceId, d.docId);
              const cid = `comb_${idx}_${d.docId}`;
              return `
                <div class="check-doc-row ${checked ? "is-checked" : ""}">
                  <input type="checkbox" id="${escapeHtml(cid)}" data-svc="${escapeHtml(d.serviceId)}" data-doc="${escapeHtml(d.docId)}" ${checked ? "checked" : ""} />
                  <label for="${escapeHtml(cid)}">
                    <strong>${escapeHtml(d.label)}</strong>
                    <span class="muted-text" style="font-size:0.78rem;"> — ${escapeHtml(d.schemeTitle)}</span>
                  </label>
                </div>
              `;
            })
            .join("")}
        </div>
      </section>
    `;

    const cardsHtml = state.checklist
      .map(
        (item) => `
      <article class="card checklist-service-card">
        <div class="panel-header-row">
          <div>
            <h2 class="card-title">${escapeHtml(bi(item.title))}</h2>
            <p class="muted-text">${escapeHtml(bi(item.benefitHighlight))}</p>
          </div>
          <div class="rec-actions no-print">
            <button type="button" class="btn btn-ghost btn-sm chk-open-btn" data-id="${escapeHtml(item.serviceId)}">${escapeHtml(t("viewDetails"))}</button>
            <button type="button" class="btn btn-ghost btn-sm chk-remove-btn" data-id="${escapeHtml(item.serviceId)}">${escapeHtml(t("removeChecklist"))}</button>
          </div>
        </div>

        <div class="next-action-box" style="margin-bottom:0.85rem;">
          <strong>${escapeHtml(t("nextActionHeading"))}:</strong> ${escapeHtml(bi(item.nextAction))}
        </div>

        <div>
          <strong>${escapeHtml(t("documentsHeading"))}</strong>
          <div>
            ${(item.documents || [])
              .map((doc) => {
                const checked = isDocChecked(item.serviceId, doc.id);
                const inputId = `chk_${item.serviceId}_${doc.id}`;
                return `
                  <div class="check-doc-row ${checked ? "is-checked" : ""}">
                    <input type="checkbox" id="${escapeHtml(inputId)}" data-svc="${escapeHtml(item.serviceId)}" data-doc="${escapeHtml(doc.id)}" ${checked ? "checked" : ""} />
                    <label for="${escapeHtml(inputId)}">
                      <strong>${escapeHtml(bi(doc.name))}</strong>
                      ${doc.notes && bi(doc.notes) ? `<div class="muted-text" style="font-size:0.82rem;">${escapeHtml(bi(doc.notes))}</div>` : ""}
                    </label>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>

        <div style="margin-top:0.8rem; font-size:0.86rem;">
          <strong>${escapeHtml(t("officialLinksHeading"))}:</strong>
          ${(item.officialLinks || [])
            .map((lnk) => `<span style="margin-right:0.85rem;"><a class="source-link" href="${escapeHtml(lnk.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(bi(lnk.label))} ↗</a></span>`)
            .join("")}
        </div>
      </article>
    `
      )
      .join("");

    body.innerHTML = combinedHtml + cardsHtml;

    body.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener("change", () => {
        setDocChecked(cb.getAttribute("data-svc"), cb.getAttribute("data-doc"), cb.checked);
        renderChecklist();
      });
    });

    body.querySelectorAll(".chk-remove-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        state.checklist = state.checklist.filter((c) => c.serviceId !== id);
        saveSession();
        renderChecklist();
      });
    });

    body.querySelectorAll(".chk-open-btn").forEach((btn) => {
      btn.addEventListener("click", () => openSchemeModal(btn.getAttribute("data-id")));
    });
  }

  function resetAllSession(clearChecklistToo = false) {
    document.getElementById("situationQuery").value = "";
    document.getElementById("profileRole").value = "";
    document.getElementById("profileAge").value = "";
    document.getElementById("profileHousehold").value = "";
    state.selectedSituations = [];
    state.lastRecommendations = null;
    setProgressStep(1);
    renderQuickSituations();

    document.getElementById("intakeResultsArea").innerHTML = `
      <div class="empty-placeholder card">
        <h2 class="card-title">${escapeHtml(t("resultsPlaceholderTitle"))}</h2>
        <p class="muted-text">${escapeHtml(t("resultsPlaceholderDesc"))}</p>
      </div>
    `;

    if (clearChecklistToo) {
      state.checklist = [];
      state.checkedDocsByService = {};
      saveSession();
      renderChecklist();
    }
  }

  function jumpToDirectoryWithFilters({ q = "", category = "all", stage = "all", govLevel = "all" }) {
    document.getElementById("directorySearch").value = q;
    document.getElementById("directoryCategory").value = category;
    document.getElementById("directoryStage").value = stage;
    document.getElementById("directoryGovLevel").value = govLevel;
    document.getElementById("directoryVerification").value = "all";
    setView("directory");
  }

  async function init() {
    loadSession();
    hydrateFromBundle();
    updateChecklistBadge();

    document.getElementById("brandHomeBtn").addEventListener("click", () => setView("home"));
    document.getElementById("startGuidedBtn").addEventListener("click", () => setView("intake"));
    document.getElementById("browseDirectoryBtn").addEventListener("click", () => jumpToDirectoryWithFilters({}));

    document.getElementById("heroSearchForm").addEventListener("submit", (e) => {
      e.preventDefault();
      jumpToDirectoryWithFilters({ q: document.getElementById("heroSearchInput").value.trim() });
    });

    document.querySelectorAll(".hero-quick-tag").forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpToDirectoryWithFilters({ q: btn.getAttribute("data-q") });
      });
    });

    document.querySelectorAll(".quick-cat-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpToDirectoryWithFilters({ category: btn.getAttribute("data-cat") });
      });
    });

    document.querySelectorAll(".stage-filter-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpToDirectoryWithFilters({ stage: btn.getAttribute("data-stage") });
      });
    });

    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.getAttribute("data-nav")));
    });

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.getAttribute("data-lang");
        saveSession();
        applyI18n();
      });
    });

    document.getElementById("jurisdictionSelect").addEventListener("change", (e) => {
      state.jurisdictionId = e.target.value;
      saveSession();
      updateJurisdictionUI();
      updateOverviewCounts();
      if (state.activeView === "directory") loadDirectory();
      if (state.activeView === "intake" && state.lastRecommendations) submitRecommendationRequest();
    });

    document.getElementById("intakeForm").addEventListener("submit", (e) => {
      e.preventDefault();
      submitRecommendationRequest();
    });

    document.getElementById("resetIntakeBtn").addEventListener("click", () => resetAllSession(false));
    document.getElementById("printChecklistBtn").addEventListener("click", () => window.print());
    document.getElementById("clearChecklistBtn").addEventListener("click", () => resetAllSession(true));

    document.querySelectorAll(".sample-prompt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-sample");
        const sample = SAMPLE_PROMPTS[key];
        if (sample) {
          document.getElementById("situationQuery").value = sample[state.lang] || sample.en;
          state.selectedSituations = [];
          document.getElementById("profileRole").value = "";
          document.getElementById("profileAge").value = "";
          document.getElementById("profileHousehold").value = "";
          renderQuickSituations();
          submitRecommendationRequest();
        }
      });
    });

    ["directorySearch", "directoryGovLevel", "directoryCategory", "directoryStage", "directoryVerification"].forEach((id) => {
      const el = document.getElementById(id);
      const evt = id === "directorySearch" ? "input" : "change";
      el.addEventListener(evt, () => loadDirectory());
    });

    // Modal close events
    document.getElementById("modalCloseBtn").addEventListener("click", closeSchemeModal);
    document.getElementById("schemeModal").addEventListener("click", (e) => {
      if (e.target.id === "schemeModal") closeSchemeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeSchemeModal();
    });

    // Check live server health (including optional custom hero photo in static/assets/pm-modi.jpg)
    const health = await fetchWithFallback("/api/health", {}, () => null);
    if (health && health.hasCustomHeroPhoto) {
      const heroImg = document.getElementById("heroShowcaseImg");
      if (heroImg) heroImg.src = "/assets/pm-modi.jpg";
    }

    // Sync with live API if available (gracefully falls back to bundled data if unreachable)
    const jData = await fetchWithFallback("/api/jurisdictions", {}, () => ({ jurisdictions: state.jurisdictions }));
    if (jData && Array.isArray(jData.jurisdictions) && jData.jurisdictions.length) {
      state.jurisdictions = jData.jurisdictions;
    }

    const sData = await fetchWithFallback(`/api/services?jurisdiction=${encodeURIComponent(state.jurisdictionId)}`, {}, () => ({
      services: state.allServices
    }));
    if (sData && Array.isArray(sData.services) && sData.services.length) {
      sData.services.forEach((s) => {
        state.servicesCache[s.id] = s;
      });
    }

    applyI18n();

    // Expose safe integration hooks for SevaPath Chat Widget
    window.SevaPathBridge = {
      getAllServices: () => state.allServices,
      getJurisdictionId: () => state.jurisdictionId,
      getLanguage: () => state.lang,
      isInChecklist,
      addToChecklist: (id) => {
        if (isInChecklist(id)) return;
        const svc = state.servicesCache[id] || state.allServices.find((s) => s.id === id);
        if (svc) {
          toggleChecklistService(svc);
          if (state.activeView === "directory") loadDirectory();
          if (state.activeView === "checklist") renderChecklist();
        }
      },
      openDetails: (id) => openSchemeModal(id),
      fetchWithFallback,
      sanitizeLocalPrivacy,
      escapeHtml,
      bi
    };
  }

  document.addEventListener("DOMContentLoaded", init);
})();
