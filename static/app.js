/* SevaPath Client Application — Session-only state, trilingual EN/HI/KN, life-stage navigation */

(function () {
  "use strict";

  const SESSION_KEY = "sevapath_session_v2";

  const QUICK_CATEGORIES = [
    { id: "early_childhood", en: "0–5 Early Childhood", hi: "0–5 प्रारंभिक बचपन", kn: "0–5 ಬಾಲ್ಯ" },
    { id: "civic_documents", en: "IDs & Certificates (Aadhaar/PAN/DL)", hi: "पहचान व प्रमाणपत्र (आधार/पैन/DL)", kn: "ಗುರುತು ಮತ್ತು ಪ್ರಮಾಣಪತ್ರ" },
    { id: "youth_employment", en: "Jobs & Exams (CDS/UPSC/SSC)", hi: "नौकरी व परीक्षा (CDS/UPSC/SSC)", kn: "ಉದ್ಯೋಗ ಮತ್ತು ಪರೀಕ್ಷೆಗಳು" },
    { id: "education", en: "Scholarships", hi: "छात्रवृत्ति", kn: "ವಿದ್ಯಾರ್ಥಿವೇತನ" },
    { id: "women_family", en: "Women & Family", hi: "महिला व परिवार", kn: "ಮಹಿಳೆ ಮತ್ತು ಕುಟುಂಬ" },
    { id: "senior_pension", en: "Pensions (18–40 & 65+)", hi: "पेंशन (18–40 व 65+)", kn: "ಪಿಂಚಣಿ (18–40 ಮತ್ತು 65+)" },
    { id: "healthcare", en: "Healthcare", hi: "स्वास्थ्य सुरक्षा", kn: "ಆರೋಗ್ಯ ರಕ್ಷಣೆ" },
    { id: "utilities", en: "Electricity Subsidy", hi: "बिजली सब्सिडी", kn: "ವಿದ್ಯುತ್ ಸಹಾಯಧನ" },
    { id: "food_security", en: "Ration Card & Food", hi: "राशन व खाद्य सुरक्षा", kn: "ಪಡಿತರ ಚೀಟಿ" },
    { id: "disability", en: "Disability Support", hi: "दिव्यांग सहायता", kn: "ವಿಕಲಚೇತನ ನೆರವು" }
  ];

  const SAMPLE_PROMPTS = {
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
    senior: {
      en: "My 68-year-old grandmother lives in Mysuru and needs pension and hospital coverage.",
      hi: "मेरी 68 वर्षीय दादी मैसूर में रहती हैं और उन्हें पेंशन व अस्पताल सहायता चाहिए।",
      kn: "ಮೈಸೂರಿನಲ್ಲಿರುವ ನನ್ನ 68 ವರ್ಷದ ಅಜ್ಜಿಗೆ ಪಿಂಚಣಿ ಮತ್ತು ಆಸ್ಪತ್ರೆ ಚಿಕಿತ್ಸಾ ನೆರವು ಬೇಕು."
    },
    vague: {
      en: "I need help",
      hi: "मुझे मदद चाहिए",
      kn: "ನನಗೆ ಸಹಾಯ ಬೇಕು"
    }
  };

  const state = {
    lang: "en",
    jurisdictionId: "karnataka-in",
    activeView: "home",
    previousView: "home",
    selectedSituations: [],
    lastRecommendations: null,
    servicesCache: {},
    jurisdictions: [],
    checklist: [],
    intakeStep: 1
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

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.checklist)) state.checklist = parsed.checklist;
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
          checklist: state.checklist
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
    if (svc.jurisdictionId === "india-central") {
      return `<span class="scope-tag is-central">${escapeHtml(t("scopeCentral"))}</span>`;
    }
    return `<span class="scope-tag">${escapeHtml(t("scopeKarnataka"))}</span>`;
  }

  function citationHtml(source) {
    if (!source) return "";
    const langNote = source.sourceLanguage ? ` (${escapeHtml(source.sourceLanguage.toUpperCase())})` : "";
    return `
      <div class="source-citation">
        <span><strong>${escapeHtml(t("sourceLabel"))}</strong> ${escapeHtml(source.title)}${langNote} — ${escapeHtml(source.organization)}</span>
        <a class="source-link" href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.url)} ↗</a>
        <span>• ${escapeHtml(t("verifiedOn"))} <strong>${escapeHtml(source.lastVerified)}</strong></span>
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
        checkedDocs: {},
        nextAction: service.nextAction
      });
    }
    saveSession();
  }

  function setView(viewName, skipFocus = false) {
    if (viewName !== "detail") state.previousView = viewName;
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
    state.intakeStep = stepNum;
    [1, 2, 3].forEach((n) => {
      const el = document.getElementById(`progStep${n}`);
      if (!el) return;
      el.classList.remove("is-active", "is-done");
      if (n < stepNum) el.classList.add("is-done");
      if (n === stepNum) el.classList.add("is-active");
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

    if (state.activeView === "directory") loadDirectory();
    if (state.activeView === "checklist") renderChecklist();
    if (state.lastRecommendations && state.activeView === "intake") {
      renderRecommendResult(state.lastRecommendations);
    }
  }

  function updateJurisdictionUI() {
    const select = document.getElementById("jurisdictionSelect");
    if (select) {
      select.innerHTML = "";
      const list = state.jurisdictions.length
        ? state.jurisdictions
        : [
            { id: "karnataka-in", name: { en: "Karnataka + Central India (Pilot)", hi: "कर्नाटक + केंद्रीय भारत", kn: "ಕರ್ನಾಟಕ + ಕೇಂದ್ರ ಭಾರತ" } },
            { id: "india-central", name: { en: "All India — Central Govt", hi: "अखिल भारतीय — केंद्र सरकार", kn: "ಅಖಿಲ ಭಾರತ — ಕೇಂದ್ರ" } },
            { id: "other-region", name: { en: "Other State-Specific Services", hi: "अन्य राज्य सेवाएं", kn: "ಇತರ ರಾಜ್ಯ ಸೇವೆಗಳು" } }
          ];
      list.forEach((j) => {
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

  async function submitRecommendationRequest(extraOverrides = {}) {
    const area = document.getElementById("intakeResultsArea");
    area.innerHTML = `<div class="results-stack"><div class="skeleton-card"></div><div class="skeleton-card"></div></div>`;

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

    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.lastRecommendations = data;
      renderRecommendResult(data);
    } catch (_) {
      area.innerHTML = `<div class="alert-banner alert-error" role="alert">${escapeHtml(t("errorFetch"))}</div>`;
    }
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
    if (data.aiSummary && data.aiSummary.text) {
      blocks.push(`<div class="alert-banner alert-info"><strong>Overview (${escapeHtml(data.aiSummary.provider)}):</strong> ${escapeHtml(data.aiSummary.text)}</div>`);
    } else {
      blocks.push(`<div class="alert-banner alert-info">${escapeHtml(data.message)}</div>`);
    }

    const cardsHtml = (data.recommendations || [])
      .map((rec) => {
        const svc = rec.service;
        state.servicesCache[svc.id] = svc;
        const saved = isInChecklist(svc.id);
        const reasons = rec.matchReasons[state.lang] || rec.matchReasons.en || [];
        const missing = rec.missingInformation[state.lang] || rec.missingInformation.en || [];
        const confLabel =
          rec.confidence === "strong"
            ? state.lang === "hi" ? "मजबूत मिलान" : state.lang === "kn" ? "ಉತ್ತಮ ಹೊಂದಾಣಿಕೆ" : "Strong match"
            : rec.confidence === "prerequisite"
            ? state.lang === "hi" ? "आवश्यक पहला कदम" : state.lang === "kn" ? "ಪೂರ್ವಭಾವಿ ಹಂತ" : "Prerequisite"
            : state.lang === "hi" ? "संभावित मिलान" : state.lang === "kn" ? "ಸಂಭಾವ್ಯ" : "Possible match";

        const confClass = rec.confidence === "strong" ? "badge-strong" : rec.confidence === "prerequisite" ? "badge-partial" : "badge-possible";

        return `
          <article class="rec-card">
            <div class="rec-card-header">
              <div class="badge-row">
                <span class="badge ${confClass}">${escapeHtml(confLabel)}</span>
                ${scopeBadgeHtml(svc)}
                ${verificationBadgeHtml(svc.verificationStatus)}
              </div>
              <span class="muted-text" style="font-size:0.76rem;">${escapeHtml(t("verifiedOn"))} ${escapeHtml(svc.lastVerified)}</span>
            </div>

            <h3 class="rec-title">${escapeHtml(bi(svc.title))}</h3>
            <p class="muted-text">${escapeHtml(bi(svc.summary))}</p>
            <div class="benefit-pill">${escapeHtml(bi(svc.benefitHighlight))}</div>

            ${
              reasons.length
                ? `<div class="reason-box">
                    <strong>${escapeHtml(t("whyApplies"))}</strong>
                    <ul>${reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
                  </div>`
                : ""
            }

            ${
              missing.length
                ? `<div class="missing-box">
                    <strong>${escapeHtml(t("missingInfo"))}:</strong>
                    ${missing.map((m) => `<div>• ${escapeHtml(m)}</div>`).join("")}
                  </div>`
                : ""
            }

            <div class="rec-actions">
              <button type="button" class="btn btn-primary btn-sm view-service-btn" data-service-id="${escapeHtml(svc.id)}">
                ${escapeHtml(t("viewDetails"))}
              </button>
              <button type="button" class="btn btn-secondary btn-sm save-checklist-btn" data-service-id="${escapeHtml(svc.id)}">
                ${escapeHtml(saved ? t("savedChecklist") : t("saveChecklist"))}
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    blocks.push(`<div class="results-stack">${cardsHtml}</div>`);
    area.innerHTML = blocks.join("");

    area.querySelectorAll(".view-service-btn").forEach((btn) => {
      btn.addEventListener("click", () => openServiceDetail(btn.getAttribute("data-service-id")));
    });
    area.querySelectorAll(".save-checklist-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleChecklistService(state.servicesCache[btn.getAttribute("data-service-id")]);
        renderRecommendResult(data);
      });
    });
  }

  async function openServiceDetail(serviceId) {
    let svc = state.servicesCache[serviceId];
    if (!svc) {
      try {
        const res = await fetch(`/api/services/${encodeURIComponent(serviceId)}`);
        if (!res.ok) throw new Error("Not found");
        const payload = await res.json();
        svc = payload.service;
        state.servicesCache[svc.id] = svc;
      } catch (_) {
        showAlert(t("errorFetch"), "error");
        return;
      }
    }

    const saved = isInChecklist(svc.id);
    const translationBanner =
      state.lang !== "en" && svc.translatedFrom === "en"
        ? `<div class="alert-banner alert-info" style="margin-top:0.75rem;">${escapeHtml(t("translationBadge"))}</div>`
        : "";

    const container = document.getElementById("detailContent");
    container.innerHTML = `
      <div class="detail-back-row">
        <button type="button" class="btn btn-ghost" id="detailBackBtn">${escapeHtml(t("backLabel"))}</button>
        <button type="button" class="btn btn-primary" id="detailSaveChecklistBtn">
          ${escapeHtml(saved ? t("savedChecklist") : t("saveChecklist"))}
        </button>
      </div>

      <div class="card detail-hero">
        <div class="badge-row" style="margin-bottom:0.5rem;">
          ${scopeBadgeHtml(svc)}
          ${verificationBadgeHtml(svc.verificationStatus)}
          <span class="scope-tag">${escapeHtml(t("demoDataLabel"))}</span>
          <span class="muted-text" style="font-size:0.8rem;">${escapeHtml(t("verifiedOn"))} <strong>${escapeHtml(svc.lastVerified)}</strong></span>
        </div>
        <h1 id="detailTitle" class="page-title">${escapeHtml(bi(svc.title))}</h1>
        <p class="muted-text" style="font-size:1rem;">${escapeHtml(bi(svc.summary))}</p>
        <div class="benefit-pill">${escapeHtml(bi(svc.benefitHighlight))}</div>
        ${translationBanner}
      </div>

      <div class="next-action-box">
        <h2 class="card-title">${escapeHtml(t("nextActionHeading"))}</h2>
        <p style="margin:0;">${escapeHtml(bi(svc.nextAction))}</p>
      </div>

      <div class="detail-grid">
        <div>
          <section class="card" style="margin-bottom:1.1rem;">
            <h2 class="card-title">${escapeHtml(t("eligibilityHeading"))}</h2>
            ${(svc.eligibilityClaims || [])
              .map(
                (c) => `
              <div class="claim-item">
                <div class="badge-row" style="margin-bottom:0.35rem;">${verificationBadgeHtml(c.verificationStatus)}</div>
                <div>${escapeHtml(bi(c.claim))}</div>
                ${c.officialChannelNote ? `<div class="muted-text" style="margin-top:0.35rem;font-size:0.83rem;"><strong>Note:</strong> ${escapeHtml(c.officialChannelNote)}</div>` : ""}
                ${citationHtml(c.source)}
              </div>
            `
              )
              .join("")}
          </section>

          <section class="card">
            <h2 class="card-title">${escapeHtml(t("stepsHeading"))}</h2>
            ${(svc.applicationSteps || [])
              .map(
                (st) => `
              <div class="step-item">
                <strong>${state.lang === "hi" ? `चरण ${st.stepNumber}` : state.lang === "kn" ? `ಹಂತ ${st.stepNumber}` : `Step ${st.stepNumber}`}</strong>
                <div style="margin-top:0.25rem;">${escapeHtml(bi(st.instruction))}</div>
                ${citationHtml(st.source)}
              </div>
            `
              )
              .join("")}
          </section>
        </div>

        <div>
          <section class="card" style="margin-bottom:1.1rem;">
            <h2 class="card-title">${escapeHtml(t("documentsHeading"))}</h2>
            ${(svc.documents || [])
              .map(
                (d) => `
              <div class="doc-item">
                <div class="badge-row" style="margin-bottom:0.25rem;">${verificationBadgeHtml(d.verificationStatus)}</div>
                <strong>${escapeHtml(bi(d.name))}</strong>
                ${d.notes ? `<div class="muted-text" style="font-size:0.85rem;margin-top:0.2rem;">${escapeHtml(bi(d.notes))}</div>` : ""}
                ${citationHtml(d.source)}
              </div>
            `
              )
              .join("")}
          </section>

          <section class="card" style="margin-bottom:1.1rem;">
            <h2 class="card-title">${escapeHtml(t("feesHeading"))}</h2>
            <div class="doc-item">
              <div class="badge-row" style="margin-bottom:0.25rem;">${verificationBadgeHtml(svc.feeInfo.verificationStatus)}</div>
              <div><strong>${state.lang === "hi" ? "शुल्क:" : state.lang === "kn" ? "ಶುಲ್ಕ:" : "Fees:"}</strong> ${escapeHtml(bi(svc.feeInfo.text))}</div>
              ${citationHtml(svc.feeInfo.source)}
            </div>
            <div class="doc-item">
              <div class="badge-row" style="margin-bottom:0.25rem;">${verificationBadgeHtml(svc.deadlineInfo.verificationStatus)}</div>
              <div><strong>${state.lang === "hi" ? "समय-सीमा:" : state.lang === "kn" ? "ದಿನಾಂಕಗಳು:" : "Deadlines:"}</strong> ${escapeHtml(bi(svc.deadlineInfo.text))}</div>
              ${citationHtml(svc.deadlineInfo.source)}
            </div>
          </section>

          <section class="card" style="margin-bottom:1.1rem;">
            <h2 class="card-title">${escapeHtml(t("officialLinksHeading"))}</h2>
            <div class="official-links-list">
              ${(svc.officialLinks || [])
                .map(
                  (lnk) => `
                <a class="official-link-card" href="${escapeHtml(lnk.url)}" target="_blank" rel="noopener noreferrer">
                  <div>
                    <div>${escapeHtml(bi(lnk.label))}</div>
                    <div class="muted-text" style="font-size:0.78rem;">${escapeHtml(lnk.organization)}</div>
                  </div>
                  <span aria-hidden="true">↗</span>
                </a>
              `
                )
                .join("")}
            </div>
          </section>

          ${
            (svc.uncertainties || []).length
              ? `<section class="card">
                  <h2 class="card-title">${escapeHtml(t("uncertaintiesHeading"))}</h2>
                  <div class="missing-box" style="margin-bottom:0;">
                    ${svc.uncertainties.map((u) => `<div>• ${escapeHtml(bi(u))}</div>`).join("")}
                  </div>
                </section>`
              : ""
          }
        </div>
      </div>
    `;

    document.getElementById("detailBackBtn").addEventListener("click", () => {
      setView(state.previousView || "intake");
    });

    document.getElementById("detailSaveChecklistBtn").addEventListener("click", () => {
      toggleChecklistService(svc);
      openServiceDetail(svc.id);
    });

    setView("detail");
  }

  async function loadDirectory() {
    const grid = document.getElementById("directoryGrid");
    const countTag = document.getElementById("directoryCountTag");
    const q = document.getElementById("directorySearch").value.trim();
    const stage = document.getElementById("directoryStage").value;
    const category = document.getElementById("directoryCategory").value;
    const verification = document.getElementById("directoryVerification").value;

    grid.innerHTML = `<div class="skeleton-card"></div><div class="skeleton-card"></div>`;

    try {
      const url = `/api/services?jurisdiction=${encodeURIComponent(state.jurisdictionId)}&q=${encodeURIComponent(q)}&lifeStage=${encodeURIComponent(stage)}&category=${encodeURIComponent(category)}&verification=${encodeURIComponent(verification)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (countTag) {
        countTag.textContent = `${data.total} ${state.lang === "hi" ? "सेवाएं" : state.lang === "kn" ? "ಸೇವೆಗಳು" : "services"}`;
      }

      if (!data.services || data.services.length === 0) {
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
          const saved = isInChecklist(svc.id);
          return `
            <article class="rec-card">
              <div class="rec-card-header">
                <div class="badge-row">
                  ${scopeBadgeHtml(svc)}
                  ${verificationBadgeHtml(svc.verificationStatus)}
                </div>
                <span class="muted-text" style="font-size:0.75rem;">${escapeHtml(svc.lastVerified)}</span>
              </div>
              <h2 class="rec-title">${escapeHtml(bi(svc.title))}</h2>
              <p class="muted-text">${escapeHtml(bi(svc.summary))}</p>
              <div class="benefit-pill">${escapeHtml(bi(svc.benefitHighlight))}</div>
              <div class="rec-actions">
                <button type="button" class="btn btn-primary btn-sm dir-view-btn" data-id="${escapeHtml(svc.id)}">${escapeHtml(t("viewDetails"))}</button>
                <button type="button" class="btn btn-secondary btn-sm dir-save-btn" data-id="${escapeHtml(svc.id)}">${escapeHtml(saved ? t("savedChecklist") : t("saveChecklist"))}</button>
              </div>
            </article>
          `;
        })
        .join("");

      grid.querySelectorAll(".dir-view-btn").forEach((btn) => {
        btn.addEventListener("click", () => openServiceDetail(btn.getAttribute("data-id")));
      });
      grid.querySelectorAll(".dir-save-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          toggleChecklistService(state.servicesCache[btn.getAttribute("data-id")]);
          loadDirectory();
        });
      });
    } catch (_) {
      grid.innerHTML = `<div class="alert-banner alert-error">${escapeHtml(t("errorFetch"))}</div>`;
    }
  }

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

    body.innerHTML = state.checklist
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
                const checked = Boolean(item.checkedDocs && item.checkedDocs[doc.id]);
                const inputId = `chk_${item.serviceId}_${doc.id}`;
                return `
                  <div class="check-doc-row ${checked ? "is-checked" : ""}">
                    <input type="checkbox" id="${escapeHtml(inputId)}" data-svc="${escapeHtml(item.serviceId)}" data-doc="${escapeHtml(doc.id)}" ${checked ? "checked" : ""} />
                    <label for="${escapeHtml(inputId)}">
                      <strong>${escapeHtml(bi(doc.name))}</strong>
                      ${doc.notes ? `<div class="muted-text" style="font-size:0.83rem;">${escapeHtml(bi(doc.notes))}</div>` : ""}
                    </label>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>

        <div style="margin-top:0.85rem; font-size:0.86rem;">
          <strong>${escapeHtml(t("officialLinksHeading"))}:</strong>
          ${(item.officialLinks || [])
            .map((lnk) => `<span style="margin-right:0.85rem;"><a class="source-link" href="${escapeHtml(lnk.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(bi(lnk.label))} ↗</a></span>`)
            .join("")}
        </div>
      </article>
    `
      )
      .join("");

    body.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener("change", () => {
        const svcId = cb.getAttribute("data-svc");
        const docId = cb.getAttribute("data-doc");
        const entry = state.checklist.find((c) => c.serviceId === svcId);
        if (entry) {
          entry.checkedDocs = entry.checkedDocs || {};
          entry.checkedDocs[docId] = cb.checked;
          saveSession();
          renderChecklist();
        }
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
      btn.addEventListener("click", () => openServiceDetail(btn.getAttribute("data-id")));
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
      saveSession();
      renderChecklist();
    }
  }

  async function init() {
    loadSession();
    updateChecklistBadge();

    document.getElementById("brandHomeBtn").addEventListener("click", () => setView("home"));
    document.getElementById("startGuidedBtn").addEventListener("click", () => setView("intake"));
    document.getElementById("browseDirectoryBtn").addEventListener("click", () => setView("directory"));

    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.getAttribute("data-nav")));
    });

    document.querySelectorAll(".stage-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stage = btn.getAttribute("data-stage");
        const dirStage = document.getElementById("directoryStage");
        if (dirStage) dirStage.value = stage;
        setView("directory");
      });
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

    ["directorySearch", "directoryStage", "directoryCategory", "directoryVerification"].forEach((id) => {
      const el = document.getElementById(id);
      const evt = id === "directorySearch" ? "input" : "change";
      el.addEventListener(evt, () => loadDirectory());
    });

    try {
      const [jRes, hRes] = await Promise.all([fetch("/api/jurisdictions"), fetch("/api/health")]);
      if (jRes.ok) {
        const jData = await jRes.json();
        state.jurisdictions = jData.jurisdictions || [];
      }
      if (hRes.ok) {
        const hData = await hRes.json();
        const badge = document.getElementById("footerModeBadge");
        if (badge && hData.ai) {
          badge.textContent = hData.ai.configured
            ? `Mode: Grounded AI (${hData.ai.provider})`
            : "Mode: Deterministic Demo";
        }
      }
    } catch (_) {}

    applyI18n();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
