/* SevaPath Scheme-Grounded Assistant Chatbot (Live API + Offline Mirrored Fallback) */

(function () {
  "use strict";

  const CHAT_SESSION_KEY = "sevapath_chat_v1";

  const STARTER_CHIPS = [
    "Documents for Gruha Lakshmi",
    "PM-KISAN eligibility",
    "70+ health cover",
    "Karnataka guarantee schemes",
    "How to apply for Yuva Nidhi?"
  ];

  const SCHEME_ALIASES = [
    [["pm-kisan", "pm kisan", "pmkisan", "kisan samman", "kissan", "6000"], "pm-kisan"],
    [["pmuy", "ujjwala", "ujwala", "ujjawala", "lpg", "gas cylinder", "cooking gas"], "pmuy"],
    [["ab pm-jay", "pm-jay", "pmjay", "ayushman", "ayusman", "aayushman", "vaya vandana", "70+"], "ab-pm-jay"],
    [["ab-ark", "arogya karnataka", "sast"], "ab-ark-health"],
    [["svanidhi", "swanidhi", "pm svanidhi", "street vendor", "hawker", "vending"], "pm-svanidhi"],
    [["pm-usp", "pm usp", "csss", "central sector scholarship"], "pm-usp-csss"],
    [["gruha lakshmi", "gruhalakshmi", "griha lakshmi", "gruh lakshmi"], "gruha-lakshmi"],
    [["gruha jyothi", "gruhajyothi", "griha jyothi", "gruha jyoti", "200 units", "bescom"], "gruha-jyothi"],
    [["shakti", "sakthi", "free bus", "bus pass", "ksrtc", "bmtc"], "shakti-bus-travel"],
    [["yuva nidhi", "yuvanidhi", "yuva nidi"], "yuva-nidhi"],
    [["anna bhagya", "annabhagya", "ahara", "ration card"], "anna-bhagya-ahara"],
    [["pulse polio", "polio", "u-win", "uwin", "immunization", "vaccine"], "pulse-polio-uwin"],
    [["sukanya", "samriddhi", "ssy", "girl child savings"], "sukanya-samriddhi"],
    [["baal aadhaar", "bal aadhaar", "biometric update", "uidai", "aadhaar", "aadhar"], "baal-aadhaar-mbu"],
    [["pan card", "form 49a", "e-pan", "protean"], "pan-card-protean"],
    [["driving licence", "driving license", "learner licence", "parivahan", "sarathi", "rto"], "parivahan-driving-licence"],
    [["voter id", "voter card", "form 6", "e-epic", "eci"], "voter-id-eci"],
    [["upsc cds", "cds exam", "combined defence", "ima", "ota"], "upsc-cds-exam"],
    [["upsc cse", "civil services", "ias", "ips"], "upsc-cse-exam"],
    [["ssc", "cgl", "chsl"], "ssc-cgl-chsl"],
    [["atal pension", "apy", "pm-sym", "pmsym", "shram yogi", "maandhan"], "atal-pension-pmsym"],
    [["sandhya suraksha", "senior citizen pension", "old age pension"], "sandhya-suraksha"],
    [["ssp", "state scholarship portal"], "ssp-scholarship"],
    [["disability pension", "physically handicapped", "udid"], "disability-pension"],
    [["nadakacheri", "caste certificate", "income certificate", "rd number"], "nadakacheri-certificates"]
  ];

  const GUARANTEE_IDS = [
    "gruha-lakshmi",
    "shakti-bus-travel",
    "gruha-jyothi",
    "yuva-nidhi",
    "anna-bhagya-ahara"
  ];

  const STOPWORDS = new Set([
    "i", "me", "my", "we", "our", "you", "your", "it", "this", "that", "for", "of", "the",
    "a", "an", "is", "are", "am", "was", "be", "to", "in", "on", "at", "with", "what",
    "which", "who", "how", "can", "do", "does", "need", "needed", "want", "tell", "give",
    "show", "please", "about", "any", "there", "scheme", "schemes", "yojana", "karnataka",
    "india", "government", "govt", "portal", "official", "website", "link", "url"
  ]);

  const chatState = {
    isOpen: false,
    lastSchemeId: null,
    messages: [] // { role: 'user' | 'bot', text, payload? }
  };

  function loadChatSession() {
    try {
      const raw = sessionStorage.getItem(CHAT_SESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.messages)) chatState.messages = parsed.messages;
      if (parsed.lastSchemeId) chatState.lastSchemeId = parsed.lastSchemeId;
    } catch (_) {}
  }

  function saveChatSession() {
    try {
      sessionStorage.setItem(
        CHAT_SESSION_KEY,
        JSON.stringify({
          lastSchemeId: chatState.lastSchemeId,
          messages: chatState.messages
        })
      );
    } catch (_) {}
  }

  function detectIntentLocal(text) {
    const q = text.toLowerCase();
    if (/document|docs|paper|certificate|kyc|carry|दस्तावेज़|ದಾಖಲೆ/.test(q)) return "required_documents";
    if (/how to apply|apply|step|process|register|आवेदन|ಅರ್ಜಿ/.test(q)) return "application_process";
    if (/official website|website|portal|link|url|site|वेबसाइट|ಲಿಂಕ್/.test(q)) return "official_sources";
    if (/eligible|eligibility|qualify|criteria|excluded|can i get|am i|पात्र|ಅರ್ಹ/.test(q)) return "eligibility";
    if (/age|years old|yr old|yrs old|cutoff|minimum age|maximum age|आयु|ವಯಸ್ಸು/.test(q)) return "age_requirement";
    if (/income|salary|tax|lakh|bpl|apl|earn|आय|ಆದಾಯ/.test(q)) return "income_requirement";
    if (/benefit|how much|amount|money|rupees|allowance|लाभ|ಪ್ರಯೋಜನ/.test(q)) return "benefits";
    return "full_overview";
  }

  function extractAgeLocal(text) {
    const q = text.toLowerCase();
    let m = q.match(/\b(\d{1,3})\s*(?:\+|years?\s*old|yrs?\s*old|yr\s*old|years|yrs)\b/);
    if (!m) m = q.match(/\bi\s*am\s*(\d{1,3})\b/);
    if (!m) return null;
    const val = parseInt(m[1], 10);
    return val >= 0 && val <= 115 ? val : null;
  }

  function isFollowUpLocal(text) {
    const q = text.toLowerCase();
    if (/for it|about it|of it|for this|for that|this scheme|that scheme|same scheme|its /.test(q)) return true;
    const tokens = (q.match(/[a-z0-9]+/g) || []).filter((t) => !STOPWORDS.has(t));
    const intentWords = new Set(["document", "documents", "docs", "needed", "required", "apply", "steps", "process", "eligibility", "eligible", "benefits", "benefit", "age", "income", "limit"]);
    return tokens.length <= 2 && tokens.every((t) => intentWords.has(t));
  }

  function formatCardLocal(svc, intent, lang) {
    const b = window.SevaPathBridge;
    const title = (svc.title && (svc.title[lang] || svc.title.en)) || "";
    const dept = svc.issuingDepartment || "";
    const govLevel = svc.governmentLevel || "Central";
    const status = svc.verificationStatus || "verified";
    const needsVerify = status === "verify_current_rules_before_public_display" || status === "needs_verification";
    const summary = (svc.summary && (svc.summary[lang] || svc.summary.en)) || "";
    const benefit = (svc.benefitHighlight && (svc.benefitHighlight[lang] || svc.benefitHighlight.en)) || "";
    const ageIncome = (svc.ageIncomeRequirements && (svc.ageIncomeRequirements[lang] || svc.ageIncomeRequirements.en)) || "";
    const nextAction = (svc.nextAction && (svc.nextAction[lang] || svc.nextAction.en)) || "";
    const claims = (svc.eligibilityClaims || []).map((c) => (c.claim && (c.claim[lang] || c.claim.en)) || "");
    const docs = (svc.documents || []).map((d) => (d.name && (d.name[lang] || d.name.en)) || "");
    const steps = (svc.applicationSteps || []).map((st) => `Step ${st.stepNumber}: ${(st.instruction && (st.instruction[lang] || st.instruction.en)) || ""}`);
    const sources = svc.officialSources || (svc.officialLinks || []).map((l) => ({ title: b.bi(l.label), url: l.url, organization: l.organization || dept }));

    let sectionHeading = "Scheme Overview & Next Steps";
    let bullets = [benefit, ...claims.slice(0, 2)];
    let leadText = summary;

    if (intent === "required_documents") {
      sectionHeading = "Required Documents";
      bullets = docs;
      leadText = `Here are the verified documents required for ${title}:`;
    } else if (intent === "eligibility") {
      sectionHeading = "Eligibility Criteria";
      bullets = ageIncome ? [...claims, `Age & Income: ${ageIncome}`] : claims;
      leadText = `Eligibility rules for ${title}:`;
    } else if (intent === "benefits") {
      sectionHeading = "Scheme Benefits";
      bullets = [benefit, summary];
      leadText = `Benefits provided under ${title}:`;
    } else if (intent === "application_process") {
      sectionHeading = "Step-by-Step Application Process";
      bullets = steps;
      leadText = `How to apply for ${title}:`;
    } else if (intent === "age_requirement" || intent === "income_requirement") {
      sectionHeading = "Age & Income Requirements";
      bullets = [...(ageIncome ? [ageIncome] : []), ...claims.slice(0, 2)];
      leadText = `Age and income criteria for ${title}:`;
    } else if (intent === "official_sources") {
      sectionHeading = "Official Source Portals";
      bullets = sources.map((s) => `${s.title || "Official Portal"} — ${s.url}`);
      leadText = `Verified official portal(s) for ${title}:`;
    }

    return {
      schemeId: svc.id,
      schemeName: title,
      governmentLevel: govLevel,
      issuingDepartment: dept,
      verificationStatus: status,
      needsVerificationNotice: needsVerify,
      intent,
      sectionHeading,
      leadText,
      bullets,
      nextAction,
      officialSources: sources
    };
  }

  function localChatAnswer({ message, lastSchemeId, language }) {
    const b = window.SevaPathBridge;
    const priv = b.sanitizeLocalPrivacy(message || "");
    const clean = priv.sanitizedText.trim();
    const services = b.getAllServices();
    const byId = Object.fromEntries(services.map((s) => [s.id, s]));

    if (!clean) {
      return {
        status: "ok",
        privacyWarning: priv.warning,
        replyText: "Ask me about any Central India or Karnataka scheme — documents, eligibility, age limits, or official portals.",
        cards: [],
        lastSchemeId: lastSchemeId || null,
        fallbackLinks: []
      };
    }

    const intent = detectIntentLocal(clean);
    const qLower = clean.toLowerCase();

    if (qLower.includes("guarantee") && (qLower.includes("karnataka") || qLower.includes("5") || qLower.includes("schemes"))) {
      const cards = GUARANTEE_IDS.filter((id) => byId[id]).map((id) => formatCardLocal(byId[id], intent, language));
      return {
        status: "ok",
        privacyWarning: priv.warning,
        intent,
        replyText: "Here are the 5 Karnataka Guarantee Schemes in our verified dataset:",
        cards,
        lastSchemeId: cards[0] ? cards[0].schemeId : null,
        fallbackLinks: []
      };
    }

    let matchedIds = [];
    for (const [aliases, sid] of SCHEME_ALIASES) {
      for (const alias of aliases) {
        const hit = alias.length <= 3
          ? new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(qLower)
          : qLower.includes(alias);
        if (hit && !matchedIds.includes(sid)) matchedIds.push(sid);
      }
    }

    if (!matchedIds.length && lastSchemeId && byId[lastSchemeId] && isFollowUpLocal(clean)) {
      matchedIds.push(lastSchemeId);
    }

    const age = extractAgeLocal(clean);
    if (!matchedIds.length) {
      const meaningful = (qLower.match(/[a-z0-9]+/g) || []).filter((t) => !STOPWORDS.has(t));
      const scored = [];
      for (const svc of services) {
        let score = 0;
        const tags = ((svc.matchingRules && svc.matchingRules.tags) || []).map((t) => t.toLowerCase());
        const hay = [svc.title && svc.title.en, svc.summary && svc.summary.en, svc.benefitHighlight && svc.benefitHighlight.en, svc.issuingDepartment, ...tags].join(" ").toLowerCase();
        for (const tok of meaningful) {
          if (tags.includes(tok) || (svc.title && svc.title.en.toLowerCase().includes(tok))) score += 4;
          else if (tok.length >= 4 && hay.includes(tok)) score += 2;
        }
        if (age !== null) {
          const minA = (svc.matchingRules && svc.matchingRules.ageMin) ?? 0;
          const maxA = (svc.matchingRules && svc.matchingRules.ageMax) ?? 120;
          if (age >= minA && age <= maxA && score > 0) {
            score += 3;
            if (age >= 70 && ["ab-pm-jay", "ab-ark-health", "sandhya-suraksha"].includes(svc.id)) score += 4;
          } else if (age < minA || age > maxA) {
            score -= 10;
          }
        }
        if (score >= 4) scored.push([score, svc]);
      }
      scored.sort((a, b2) => b2[0] - a[0]);
      matchedIds = scored.slice(0, 3).map((p) => p[1].id);
    }

    const selected = matchedIds.map((id) => byId[id]).filter(Boolean).slice(0, 3);
    if (!selected.length) {
      return {
        status: "not_found",
        privacyWarning: priv.warning,
        intent,
        replyText: "I could not find that exact scheme or rule in SevaPath's current verified dataset (25 Central India & Karnataka schemes). Rather than guessing, please check the official government discovery portals directly:",
        cards: [],
        lastSchemeId: lastSchemeId || null,
        fallbackLinks: [
          { title: "myScheme National Portal (All India)", url: "https://www.myscheme.gov.in" },
          { title: "Karnataka Seva Sindhu Portal", url: "https://sevasindhu.karnataka.gov.in" }
        ]
      };
    }

    const cards = selected.map((svc) => formatCardLocal(svc, intent, language));
    return {
      status: "ok",
      privacyWarning: priv.warning,
      intent,
      replyText: cards.length > 1 ? `Here is the verified information from ${cards.length} matching scheme(s):` : cards[0].leadText,
      cards,
      lastSchemeId: cards[0].schemeId,
      fallbackLinks: []
    };
  }

  function renderChatMessages() {
    const container = document.getElementById("chatMessages");
    const b = window.SevaPathBridge;
    if (!container || !b) return;

    if (!chatState.messages.length) {
      container.innerHTML = `
        <div class="chat-empty-state">
          <p><strong>Ask about any verified Central or Karnataka scheme.</strong> I answer strictly from official scheme records and link directly to government portals.</p>
          <div class="chat-starter-chips">
            ${STARTER_CHIPS.map((q) => `<button type="button" class="chip-btn chat-starter-btn" data-q="${b.escapeHtml(q)}">${b.escapeHtml(q)}</button>`).join("")}
          </div>
        </div>
      `;
      container.querySelectorAll(".chat-starter-btn").forEach((btn) => {
        btn.addEventListener("click", () => sendChatMessage(btn.getAttribute("data-q")));
      });
      return;
    }

    container.innerHTML = chatState.messages
      .map((msg) => {
        if (msg.role === "user") {
          return `<div class="chat-bubble-user">${b.escapeHtml(msg.text)}</div>`;
        }

        const p = msg.payload || {};
        const privHtml = p.privacyWarning
          ? `<div class="chat-verify-note">${b.escapeHtml(p.privacyWarning)}</div>`
          : "";

        const cardsHtml = (p.cards || [])
          .map((card) => {
            const saved = b.isInChecklist(card.schemeId);
            const govClass = card.governmentLevel === "Central" ? "is-central" : "";
            return `
              <div class="chat-scheme-card">
                <div class="badge-row">
                  <span class="scope-tag ${govClass}">${b.escapeHtml(card.governmentLevel)}</span>
                </div>
                <h4 class="chat-scheme-title">${b.escapeHtml(card.schemeName)}</h4>
                <p class="chat-scheme-dept">${b.escapeHtml(card.issuingDepartment)}</p>
                ${
                  card.needsVerificationNotice
                    ? `<div class="chat-verify-note">Verify current rules on the official portal below before applying.</div>`
                    : ""
                }
                <div class="chat-scheme-section">${b.escapeHtml(card.sectionHeading)}</div>
                <ul class="chat-bullets">
                  ${(card.bullets || []).map((item) => `<li>${b.escapeHtml(item)}</li>`).join("")}
                </ul>
                ${
                  (card.officialSources || []).length
                    ? `<div class="portal-chip-row" style="margin-bottom:0.4rem;">
                        ${card.officialSources
                          .map(
                            (src) => `
                          <a class="portal-pill-link" href="${b.escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">
                            <span>${b.escapeHtml(src.title || src.url)}</span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        `
                          )
                          .join("")}
                      </div>`
                    : ""
                }
                <div class="chat-card-actions">
                  <button type="button" class="btn btn-primary btn-sm chat-detail-btn" data-id="${b.escapeHtml(card.schemeId)}">View Full Details</button>
                  <button type="button" class="btn btn-secondary btn-sm chat-chk-btn" data-id="${b.escapeHtml(card.schemeId)}">${saved ? "Added ✓" : "Add to Checklist"}</button>
                </div>
              </div>
            `;
          })
          .join("");

        const fallbackHtml = (p.fallbackLinks || []).length
          ? `<div class="portal-chip-row" style="margin-top:0.55rem;">
              ${p.fallbackLinks
                .map(
                  (lnk) => `
                <a class="portal-pill-link" href="${b.escapeHtml(lnk.url)}" target="_blank" rel="noopener noreferrer">
                  <span>${b.escapeHtml(lnk.title)}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              `
                )
                .join("")}
            </div>`
          : "";

        return `
          <div class="chat-bubble-bot">
            ${privHtml}
            <p class="chat-bot-lead">${b.escapeHtml(p.replyText || msg.text)}</p>
            ${cardsHtml}
            ${fallbackHtml}
          </div>
        `;
      })
      .join("");

    container.querySelectorAll(".chat-detail-btn").forEach((btn) => {
      btn.addEventListener("click", () => b.openDetails(btn.getAttribute("data-id")));
    });
    container.querySelectorAll(".chat-chk-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        b.addToChecklist(btn.getAttribute("data-id"));
        renderChatMessages();
      });
    });

    container.scrollTop = container.scrollHeight;
  }

  async function sendChatMessage(rawText) {
    const b = window.SevaPathBridge;
    const input = document.getElementById("chatInput");
    const text = (rawText !== undefined ? rawText : input.value).trim();
    if (!text || !b) return;
    if (rawText === undefined) input.value = "";

    const priv = b.sanitizeLocalPrivacy(text);
    chatState.messages.push({ role: "user", text: priv.sanitizedText || text });
    renderChatMessages();

    const reqPayload = {
      message: text,
      lastSchemeId: chatState.lastSchemeId,
      jurisdictionId: b.getJurisdictionId(),
      language: b.getLanguage()
    };

    const reply = await b.fetchWithFallback(
      "/api/chat",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqPayload)
      },
      () => localChatAnswer(reqPayload)
    );

    if (reply.lastSchemeId) chatState.lastSchemeId = reply.lastSchemeId;
    chatState.messages.push({ role: "bot", text: reply.replyText, payload: reply });
    saveChatSession();
    renderChatMessages();
  }

  function setDrawerOpen(open) {
    chatState.isOpen = open;
    const drawer = document.getElementById("chatDrawer");
    const fab = document.getElementById("chatFabBtn");
    drawer.classList.toggle("hidden", !open);
    fab.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      renderChatMessages();
      document.getElementById("chatInput").focus();
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadChatSession();

    const fab = document.getElementById("chatFabBtn");
    const closeBtn = document.getElementById("chatCloseBtn");
    const clearBtn = document.getElementById("chatClearBtn");
    const form = document.getElementById("chatForm");

    if (fab) fab.addEventListener("click", () => setDrawerOpen(!chatState.isOpen));
    if (closeBtn) closeBtn.addEventListener("click", () => setDrawerOpen(false));
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        chatState.messages = [];
        chatState.lastSchemeId = null;
        saveChatSession();
        renderChatMessages();
      });
    }
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        sendChatMessage();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && chatState.isOpen) setDrawerOpen(false);
    });
  });
})();
