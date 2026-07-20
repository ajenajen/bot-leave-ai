# Gengar Leave Bot - Deployment & Configuration Guide

A compact, action-focused guide to deploy Gengar Leave Bot on **GCP Cloud Run** (Backend), **Google Cloud Storage** (Static Frontend Website), and configure **SMTP/Power Automate** calendar synchronization.

---

## 🏗️ 1. GCP Cloud Run Deployment (Backend)

The backend runs containerized Node.js, handling Discord WebSocket Gateway interactions, Express API endpoints, and SMTP emails.

1. **Docker Build & Push:**
   Make sure you configure `GCP_PROJECT_ID`, `GCP_REGION`, and `GCP_AR_REPO` in the `Makefile`. Build and deploy with:

   ```bash
   make deploy-gcp-backend
   ```

   _Note: Our script automatically sets `--min-instances 1` to prevent Gengar Bot from cold-starting/going offline._

2. **GCP Environment Variables Configuration:**
   Add these variables inside your **GCP Cloud Run Console -> Edit & Deploy New Revision**:

   ```env
   # Required
   DISCORD_TOKEN=your_discord_bot_token
   CLIENT_ID=your_discord_application_client_id

   # Optional
   GUILD_ID=your_testing_server_id (comma-separated for multiple, e.g., ID1,ID2)
   PORT=8080
   DB_PATH=/leave-data/leaves.json

   # SMTP Configuration (For MS 365 / Teams Sync)
   SMTP_HOST=smtp.office365.com
   SMTP_PORT=587
   SMTP_USER=your_corporate_email@company.com
   SMTP_PASS=your_email_password_or_app_password
   SMTP_TO=recipient_mailbox_where_flow_is_listening@company.com
   ```

   _Important: Set `DB_PATH` to a mounted persistent volume path so leave records survive redeploys._

3. **Persist leaves.json across deploys (Cloud Run Volume):**

   ```bash
   # Set LEAVE_DATA_BUCKET in Makefile/env and deploy
   make deploy-gcp-backend
   ```

   The backend deploy command mounts the existing bucket to `/leave-data` and sets `DB_PATH=/leave-data/leaves.json`.

4. **Retrieve Backend URL:**
   ```bash
   gcloud run services describe gengar-leave-bot --region=asia-southeast1 --format="value(status.url)"
   ```

---

## ⚡ 2. GCP Cloud Storage Static Web Hosting (Frontend)

Host Gengar's beautiful glassmorphic dashboard on a static, high-performance GCS Bucket.

1. **Create & Sync Bucket:**
   ```bash
   # Sync static files (bucket must already exist)
   make deploy-gcp-frontend
   ```
2. **Configure Static Web & Public Permissions:**
   ```bash
   gcloud storage buckets update gs://your-gcs-bucket-name --web-main-page-suffix=index.html
   gcloud storage buckets add-iam-policy-binding gs://your-gcs-bucket-name \
       --member=allUsers --role=roles/storage.objectViewer
   ```
3. **Open Dashboard:**
   `https://storage.googleapis.com/your-gcs-bucket-name/index.html`

---

## 🔄 3. Syncing Frontend to Backend

1. Open your GCS dashboard.
2. In the **"API Link"** input box in the top-right header, paste your Cloud Run Service URL.
3. The dashboard is now connected and syncs your leaves, calendar, and Excel export dynamically!

---

## 📬 4. MS Teams Power Automate Integration

Set up an automated cloud workflow on [Microsoft Power Automate](https://make.powerautomate.com/) to process Gengar's JSON email:

1. **Trigger:** `When a new email arrives (V2) - Office 365 Outlook`
   - **Subject Filter:** `[GengarLeaveBot]`
2. **Action 1:** `Parse JSON`
   - **Content:** `Body`
   - **Schema:** Use Gengar's schema from `doc/requirement.md`.
3. **Action 2:** `Create event (V4) - Outlook Calendar`
   - **Calendar Id:** Select `"BIB_Leave Calendar"`.
   - **Subject:** Map `displayName` + `" Leave"`.
   - **Start time:** Map `startDateTime`.
   - **End time:** Map `endDateTime`.
   - **Is All Day Event:** Map `isAllDay`.
   - **Show as:** `"Out of office"`.
