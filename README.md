# 😈 Gengar Leave Bot (บอทลางานเกงการ์)

An automated team leave logging Discord Bot and full-width Web Dashboard. Gengar Bot dispatches structured JSON emails via SMTP to trigger automated Microsoft Power Automate workflows, synchronizing events directly with Outlook calendars.

---

## 🚀 Key Features

- **Thai Slash Commands:** Quick leave requests via `/ลา` (with Thai date autocomplete) and `/ลายาว` (multi-day leaves).
- **Smart Date Parsing:** Auto-converts Thai Buddhist Era years (e.g. `2569`) to Christian Era (`2026`) and validates calendar bounds.
- **Mandatory Reason Enforcing:** Strictly enforces reason validation for `ลากิจ` (Personal) and `ลาอื่นๆ` (Other) leaves.
- **English-Localized Full-Width Web Dashboard:**
  - Real-time **"Who's Out Today"** indicator.
  - Interactive Month-based grid **Leaves Calendar View** displaying all team leaves dynamically.
  - Detailed leaves table with **global search across all columns** and member/type filtering.
- **Excel Spreadsheet Utility:** Group leaves into separate worksheet tabs per employee, plus a global compilation sheet.
- **M365 / Outlook Sync:** Lightweight, secure, zero-config Outlook calendar sync via SMTP JSON email dispatching and Power Automate workflows.

---

## 📂 Project Directory Structure

```
bot-leave/
├── package.json              # NPM package configurations
├── tsconfig.json             # TypeScript compiler rules
├── jest.config.js            # Jest testing configuration
├── Dockerfile                # Secure, multi-stage production Dockerfile
├── Makefile                  # Local and GCP Cloud Run automated task shortcuts
├── .env.example              # Environment variables template file
├── doc/                      # Project Documentation Folder
│   ├── requirement.md        # Technical requirements and specifications
│   └── deploy.md             # Detailed GCP & Power Automate setup guide
├── src/                      # Application Source Code (TypeScript)
│   ├── index.ts              # Entry point (boots DB, starts Express & Discord Bot)
│   ├── config.ts             # Environment variable validation
│   ├── database/             # Persistent JSON database (leaves.json)
│   ├── services/
│   │   ├── dbService.ts      # Thread-safe local leaves JSON reader/writer
│   │   └── emailService.ts   # SMTP structured JSON email dispatching
│   ├── utils/
│   │   └── dateUtils.ts      # Date validation, leap years, BE-to-AD converter
│   ├── server/
│   │   ├── app.ts            # Express routing, JSON API & multi-tab Excel exporter
│   │   └── public/           # Frontend static dashboard files
│   │       ├── index.html    # Full-width glassmorphism dashboard UI
│   │       ├── helper.html   # Standalone Thai instruction manual website
│   │       ├── style.css     # Clean responsive styling stylesheet
│   │       └── dashboard.js  # English-translated frontend Javascript logic
│   └── bot/
│       ├── client.ts         # Discord bot client startup & event handler
│       ├── deploy-commands.ts# Dynamic multi-guild slash commands registrar
│       └── commands/
│           ├── la.ts         # /ลา Slash command & autocomplete handler
│           └── laYao.ts      # /ลายาว Slash command handler
└── tests/                    # Robust Unit & Integration Tests (Jest)
    ├── dateUtils.test.ts     # Validates date formats, leaps, and BE-AD conversions
    └── dbService.test.ts     # Validates thread-safe locks and leaves sorting
```

---

## ⚙️ Quick Start (Makefile Shortcuts)

Use our pre-configured `Makefile` to quickly manage all local development and testing tasks:

```bash
make install          # Install all dependencies silently
make test             # Execute the Jest unit test suite
make dev              # Boot local Express server and Discord bot concurrently
make build            # Compile TypeScript source code to /dist
make deploy-commands  # Register slash commands to Discord API
```

---

## 📖 Complete Guides

- For step-by-step instructions on setting up Discord Portal, configuring GCP, and creating the Power Automate workflow, see **[doc/deploy.md](./doc/deploy.md)**.
- For detailed technical requirements, validation rules, and specifications, see **[doc/requirement.md](./doc/requirement.md)**.
