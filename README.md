# SevaPath — Trusted Public-Service Navigation Assistant

SevaPath is an independent civic-tech application that turns a citizen's life stage and situation into clear, verifiable, source-cited public service guidance across **All-India Central Government** and **Karnataka State** programmes.

> **Civic Boundary Notice:** SevaPath is an independent civic information tool, **not** an official government website. It does not imply government affiliation, guarantee eligibility, or submit applications on a user's behalf. Final eligibility is always decided by the issuing government authority.

## Key Features

- **All-India Central + Karnataka State Datasets (20 Services):**
  - **0–5 yrs (Early Childhood):** Pulse Polio & U-WIN Immunization, Baal Aadhaar, Sukanya Samriddhi Yojana (up to age 10).
  - **6–17 yrs & 18+ Civic Milestones:** Aadhaar Mandatory Biometric Updates (Age 5 & 15), PAN Card (Form 49A / instant e-PAN), Parivahan Driving Licence (16+ gearless ≤50cc w/ consent; 18+ LMV/MCWG), Voter ID (Form 6, 18+), SSP Scholarships.
  - **20–60 yrs (Jobs, Recruitment & Household):** UPSC CDS (19–24 / 19–25 strict age limits), UPSC CSE (21–32 Gen / 35 OBC / 37 SC-ST, ₹100 fee), SSC CGL & CHSL (18–27 / 18–30 / 18–32), Atal Pension Yojana & PM-SYM (18–40), Yuva Nidhi, Gruha Lakshmi, Gruha Jyothi, Anna Bhagya & Ahara, AB-ArK Health.
  - **60+ yrs & Accessibility:** Sandhya Suraksha Senior Citizen Pension (65+), Disability Pension, Nadakacheri Caste & Income Certificates.
- **Trilingual Support (`EN` | `हिन्दी` | `ಕನ್ನಡ`):** Complete UI and dataset translations in English, Hindi, and Kannada, with clear translation notices.
- **Guided Intake + Life-Stage Pathways:** Conversational input, quick-select areas, age-bracket matching, and short follow-up clarification prompts when input is vague or ambiguous.
- **Per-Claim Source Grounding:** Every eligibility claim, document, fee, deadline, and step links to an official portal with a verification date — or is clearly marked **Needs verification**.
- **Privacy Guardrails & Session-Only Checklist:** Detects and redacts Aadhaar-like numbers, PAN, IFSC, and long account numbers in memory; saves checklists in `sessionStorage` only with clean print support.

## Project Structure

```text
sevapath/
├── server.py                   # Python ThreadingHTTPServer (API + static frontend)
├── .env.example                # Optional environment configuration
├── app/
│   ├── data_loader.py          # Merges Central & State service JSON datasets
│   ├── privacy.py              # Sensitive identifier detection & in-memory redaction
│   ├── engine.py               # Grounded matching, age-window guardrails & clarifications
│   └── ai_grounding.py         # Optional server-side AI overview grounded in retrieved data
├── data/
│   ├── jurisdictions.json      # All India, Karnataka + Central, and Outside Scope configs
│   ├── central_services.json   # 10 All-India Central schemes & recruitment exams (EN/HI/KN)
│   └── services.json           # 10 Karnataka state pilot services (EN/HI/KN)
├── static/
│   ├── index.html              # Editorial split-hero, life-stage grid, intake, directory, checklist
│   ├── styles.css              # Warm ivory / navy / teal / saffron editorial styling + print CSS
│   ├── i18n.js                 # English, Hindi, and Kannada UI dictionaries
│   ├── app.js                  # Client state, intake flow, detail view, directory, checklist
│   └── images/                 # Original editorial civic illustrations
└── tests/
    └── test_sevapath.py        # Grounding, trilingual, age-rule, privacy, and HTTP tests
```

## Setup & Running Locally

**Requirements:** Python 3.10+ (uses only the Python standard library — no `npm install` or `pip install` needed).

```powershell
cd C:\Users\akash\.gemini\antigravity\scratch\sevapath
C:\Users\akash\AppData\Local\Python\bin\python.exe server.py
```

Open **http://127.0.0.1:8080** in your browser.

## Running Tests

```powershell
C:\Users\akash\AppData\Local\Python\bin\python.exe -m unittest discover -s tests -v
```
