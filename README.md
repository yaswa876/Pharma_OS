# PharmaOS – AI-Powered Drug Intelligence Platform

**PharmaOS** is an enterprise-grade mobile application and intelligence backend designed for pharmaceutical researchers, oncologists, clinical trial managers, and regulatory analysts.

---

## 🔬 System Architecture

```text
pharmaos/
├── backend/                  # FastAPI Python Backend
│   ├── app/
│   │   ├── main.py           # FastAPI entrypoint, CORS, lifespan & router mounting
│   │   ├── core/             # JWT security, bcrypt hashing, config settings
│   │   ├── database/         # SQLAlchemy connection, base, and rich seed data
│   │   ├── models/           # PostgreSQL DB tables (Drugs, Trials, Biomarkers, etc.)
│   │   ├── schemas/          # Pydantic v2 validation models
│   │   ├── routers/          # 11 RESTful modular API routers
│   │   ├── services/         # Molecule analysis, AI prompt engine, stratification, reports
│   │   └── integrations/     # OpenFDA, ClinicalTrials.gov v2, PubMed, RxNorm, OpenAI
│   ├── alembic/              # Database migration configuration
│   ├── reports_storage/      # Directory for generated PDF/CSV/Excel dossier exports
│   ├── requirements.txt      # Python dependencies
│   ├── alembic.ini           # Alembic migration configuration
│   └── .env.example          # Backend environment variables
└── mobile/                   # React Native + Expo Mobile Application
    ├── app/                  # Expo Router file-based routing
    │   ├── _layout.js        # Root provider layout (PaperProvider, React Query)
    │   ├── index.js          # Animated Splash Screen with Molecular Graphic
    │   ├── login.js          # Enterprise authentication screen (Email/PW, Google, Apple)
    │   ├── signup.js         # User registration with professional research roles
    │   ├── (tabs)/           # Persistent Bottom Tabs
    │   │   ├── _layout.js    # Tab coordinator with custom persistent bottom bar
    │   │   ├── index.js      # Main Dashboard (KPIs, Activity Chart, Featured Dossiers)
    │   │   ├── search.js     # Universal multi-category Global Search
    │   │   ├── analytics.js  # Dedicated Analytics Dashboard with time filters
    │   │   └── profile.js    # User Profile, security preferences & API health
    │   ├── drugs/            # Drug Intelligence Search & Comprehensive Dossier
    │   ├── trials/           # ClinicalTrials.gov Protocol Explorer & Details
    │   ├── biomarkers/       # Biomarker Registry & Transparent 0-100 Score Breakdown
    │   ├── regulatory/       # FDA, EMA, PMDA Milestones & Timeline Engine
    │   ├── molecule/         # Interactive 2D Molecular Viewer, SMILES & Lipinski
    │   ├── stratification/   # Research Cohort Stratifier & Phenotype Builder
    │   ├── assistant/        # AI Drug Intelligence Assistant with Verified Sources
    │   ├── reports/          # PDF, CSV, Excel Dossier Generator & Repository
    │   └── saved/            # Saved Items Workspace & Favorites Management
    ├── components/           # Reusable UI components (Cards, Charts, Viewers)
    ├── services/             # Axios API integration with automatic token injection
    ├── store/                # Zustand stores for auth and app workspace state
    ├── theme/                # Lavender/Royal Purple design system (#6C4DFF)
    ├── package.json          # Node dependencies
    └── app.json              # Expo application configuration
```

---

## 🎨 Design System

- **Primary Color:** `#6C4DFF` (Deep vibrant royal purple)
- **Secondary Color:** `#9B7BFF` (Soft lavender violet)
- **Background:** `#F8F7FC` (Clean slate lavender)
- **Card Background:** `#FFFFFF`
- **Primary Text:** `#17152B`
- **Secondary Text:** `#77748B`
- **Success:** `#20B879`
- **Warning:** `#FFB547`
- **Error:** `#F05268`
- **Card Radius:** `16–24px`

---

## 🚀 Quick Start Guide

### 1. Backend Setup (FastAPI & PostgreSQL / SQLite Fallback)

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create a virtual environment and activate it:
   ```bash
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```

3. Install backend dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure environment variables:
   Copy `.env.example` to `.env`.
   - If PostgreSQL is running locally:
     `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pharmaos_db`
   - If running in local standalone development mode, SQLite fallback is enabled by default:
     `DATABASE_URL=sqlite:///./pharmaos.db`
   - Provide your `OPENAI_API_KEY` (optional; if omitted, the built-in deterministic biomedical knowledge engine handles inquiries seamlessly).

5. Launch the FastAPI server:
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```

6. Access the Interactive API Documentation:
   - **Swagger UI:** [http://localhost:8000/docs](http://localhost:8000/docs)
   - **ReDoc:** [http://localhost:8000/redoc](http://localhost:8000/redoc)

---

### 2. Default Seed Credentials

The database automatically seeds an initial senior researcher profile upon first launch:
- **Email:** `researcher@pharmaos.ai`
- **Password:** `password123`
- **Role:** `Clinical Researcher`

You can also create new researcher accounts directly via the Sign Up screen.

---

### 3. Frontend Setup (React Native with Expo)

1. Navigate to the mobile directory:
   ```bash
   cd mobile
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Launch the Expo Development Server:
   ```bash
   npx expo start
   ```

4. Running the application:
   - **Android Emulator:** Press `a` in the terminal. The API service automatically connects to `http://10.0.2.2:8000/api`.
   - **iOS Simulator:** Press `i` in the terminal. The API service connects to `http://127.0.0.1:8000/api`.
   - **Expo Go (Physical Device):** Ensure your mobile device and computer are on the same Wi-Fi network, set `EXPO_PUBLIC_API_URL=http://<YOUR_COMPUTER_IP>:8000/api` in `mobile/.env`, and scan the QR code.
   - **Web Browser:** Press `w` in the terminal.

---

## 🧩 Key Modules & Capabilities

1. **Animated Splash Screen:** Animated molecular illustration with fade-in branding.
2. **Enterprise Authentication:** JWT Bearer tokens with email/password validation, session persistence, and role-based profiles.
3. **Home Dashboard:** Dynamic overview KPIs, Research Activity trend chart, Trial phase breakdown, and quick action cards.
4. **Global Search:** Multi-category search querying drugs, clinical trials, biomarkers, and regulatory documents simultaneously.
5. **Drug Intelligence Module:** Search and inspect deep dossiers (Overview, Indications, MOA, Dosages, Side Effects, Drug Interactions, Contraindications, Regulatory Milestones, Related Trials).
6. **Clinical Trials Module:** Real-time integration with ClinicalTrials.gov API v2 with condition, phase, status, and sponsor filters.
7. **Biomarker Registry:** Transparent 0–100 evidence scoring algorithm evaluated across clinical relevance (25), evidence quality (20), validation strength (20), diagnostic utility (15), and therapeutic association (20).
8. **Molecule Analyzer:** SMILES parser, Lipinski Rule of 5 druglikeness evaluation, and interactive 2D vector molecular viewer with Zoom, Rotate, and Reset controls.
9. **Patient Stratification Engine:** Research cohort modeling with multi-factor criteria (disease, biomarker status, stage, age, prior therapies) with epidemiological prevalence estimates.
10. **AI Drug Intelligence Assistant:** Scientific chat interface powered by GPT-4o with clinical safety guardrails and verified citations from FDA, ClinicalTrials.gov, and PubMed.
11. **Dossier Report Generator:** Generates real PDF, CSV, and Excel reports on demand with persistent file downloads.
12. **Saved Items & Bookmarks:** Cross-entity favorites list linked to the authenticated researcher profile.
13. **Persistent Bottom Navigation:** 5-tab persistent bottom bar (Home, Search, Center Quick Add (+), Analytics, Profile).

---

## 🛡️ Biomedical Research Notice

PharmaOS is engineered for scientific research, drug discovery planning, and regulatory intelligence analysis. Outputs, transparent biomarker scores, and cohort stratification models are intended for research purposes and do not constitute clinical treatment advice.
