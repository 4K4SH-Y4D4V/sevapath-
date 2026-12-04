# SevaPath — Trusted Public-Service Navigation Assistant

SevaPath is an independent civic-tech application that turns a citizen's life stage and situation into clear, verifiable, source-cited public service guidance across **All-India Central Government** and **Karnataka State** programmes.

> **Civic Boundary Notice:** SevaPath is an independent civic information tool, **not** an official government website. It does not imply government affiliation, guarantee eligibility, or submit applications on a user's behalf. Final eligibility is always decided by the issuing government authority.

## Key Features

- **Merged 25-Scheme Dataset (`sahayak_schemes.json` + Central + Karnataka):**
  - **Central Schemes from `sahayak_schemes.json`:** PM-KISAN, PMUY (Ujjwala), AB PM-JAY, PM SVANidhi, PM-USP CSSS.
  - **Karnataka Guarantee Schemes:** Anna Bhagya & Ahara, Shakti Free Bus Travel, Gruha Jyothi, Gruha Lakshmi, Yuva Nidhi.
  - **All Life Stages (`0–5` to `60+`):** Pulse Polio & U-WIN, Sukanya Samriddhi Yojana, Baal Aadhaar & Age 5/15 Biometric Updates, PAN Card, Parivahan Driving Licence (16+/18+), Voter ID (Form 6), UPSC CDS (19–25), UPSC CSE (21–32+), SSC CGL/CHSL, Atal Pension / PM-SYM, Sandhya Suraksha Pension, SSP Scholarships, AB-ArK, Disability Pension, and Nadakacheri Certificates.
- **Zero Connection Errors (Live API + Resilient Offline Bundle):**
  - `server.py` exposes CORS-enabled endpoints (`/api/health`, `/health`, `/api/services`, `/schemes`, `/api/recommend`, `/recommend`).
  - `static/schemes_bundle.js` bundles the merged dataset locally so the Overview search, Service Directory, Guided Finder, Detail Modal, and Checklist work 100% standalone even if the backend server is unreachable.
- **Redesigned Overview, Scheme Cards & Full Detail Modal:**
  - Hero instant smart search bar + popular search tags + Quick Category cards with live scheme counts + Life-Stage cards.
  - Every card displays Government Level (`Central` vs `State — Karnataka`), Category, Issuing Department, clickable Official Source portal pills, Benefits, **View Full Details**, and **Add to Checklist**.
  - Full Detail Modal shows Overview & Benefits, Eligibility Criteria, Age & Income Requirements, Required Documents with interactive checkboxes, Step-by-Step Application Process, clickable Official Source Portals, and Verification Status notices (`verify_current_rules_before_public_display`).
- **Trilingual (`EN` | `हिन्दी` | `ಕನ್ನಡ`) & Session-Only Privacy:** Redacts Aadhaar/PAN/bank numbers in memory and persists checklists only in `sessionStorage` with Print & Combined Documents view.

## Setup & Running Locally

```powershell
cd C:\Users\akash\.gemini\antigravity\scratch\sevapath
C:\Users\akash\AppData\Local\Python\bin\python.exe server.py
```

Open **http://127.0.0.1:8080** in your browser.

## Running Tests

```powershell
C:\Users\akash\AppData\Local\Python\bin\python.exe -m unittest discover -s tests -v
```
