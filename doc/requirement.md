# Gengar Leave Bot - Project Requirements

A production-ready Discord Bot and Web Dashboard system designed to automate team leave logging, provide a beautiful visual dashboard calendar, and sync events with Microsoft Teams Outlook Calendars via SMTP-triggered Power Automate workflows.

---

## 1. System Functionality

- **Primary Interface:** Discord Chat using Thai Slash Commands for fast and intuitive leave logging.
- **Data Persistence:** Local `leaves.json` file database with thread-safe queue lock management.
- **Web Dashboard:** Clean, english-localized, full-width glassmorphism webpage serving as:
  - Active leaves list showing who is away today.
  - Interactive grid-based monthly calendar highlighting leaves.
  - Leaves data table with global column search and member/type filtering.
- **Spreadsheet Utility:** One-click Excel export grouping leave histories into separate worksheet tabs per employee, plus a global compilation sheet.
- **Teams Sync:** Asynchronously dispatches structured JSON emails via SMTP to trigger an automated Microsoft Power Automate workflow.

---

## 2. Command Reference & Validation Rules

### A. Single-Day / Half-Day Leave (`/ลา`)
- **Format:** `/ลา date:[date] period:[period] type:[type] reason:[reason] email:[email]`
- **Fields:**
  - `date` (Required): `DD/MM/YYYY` (accepts Thai Buddhist Era year, auto-converts B.E. to A.D. in backend). Supports autocomplete date recommendations.
  - `period` (Required): `เต็มวัน (09:00 - 18:00)`, `ครึ่งวันเช้า (09:00 - 12:00)`, or `ครึ่งวันหลัง (13:00 - 18:00)`.
  - `type` (Required): `ลาป่วย`, `ลาพักร้อน`, `ลากิจ`, `ลาอบรม`, or `ลาอื่นๆ`.
  - `reason` (Optional*): Mandatory for `ลากิจ` and `ลาอื่นๆ`. Rejects with error if omitted.
  - `email` (Optional): Corporate email to route leave event directly to user's personal calendar.

### B. Continuous Multi-Day Leave (`/ลายาว`)
- **Format:** `/ลายาว start-date:[date] end-date:[date] type:[type] reason:[reason] email:[email]`
- **Fields:**
  - `start-date` (Required): Start date in `DD/MM/YYYY` format.
  - `end-date` (Required): End date in `DD/MM/YYYY` format. Must not be prior to `start-date`.
  - `type` (Required): `ลาป่วย`, `ลาพักร้อน`, `ลากิจ`, `ลาอบรม`, or `ลาอื่นๆ`.
  - `reason` (Optional*): Mandatory for `ลากิจ` and `ลาอื่นๆ`. Rejects with error if omitted.
  - `email` (Optional): Corporate email to route leave event directly to user's personal calendar.

---

## 3. Microsoft 365 Sync Architecture

Gengar Bot uses **Nodemailer SMTP + Microsoft Power Automate** to avoid complex admin consents:
1. Upon successful Discord leave submission, Gengar Bot dispatches a structured plain-text JSON email using your configuration.
2. A free Power Automate cloud workflow is triggered by the email.
3. The workflow parses Gengar's JSON and uses **"Create event (V4)"** to add the event directly inside your `"BIB_Leave Calendar"`.
