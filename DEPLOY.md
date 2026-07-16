# Gengar Leave Bot - GCP Deployment Guide (แบบกระชับ)

คู่มือการดีพลอย **Gengar Leave Bot** ไปยัง Google Cloud Platform (GCP) โดยแยกส่วนระบบบอท/หลังบ้านเป็น **GCP Cloud Run** และส่วนหน้ารายงานสแตติกเป็น **Google Cloud Storage (GCS) Bucket**

---

## 🏗️ 1. การเตรียมการบน GCP (Prerequisites)

1. สมัครใช้งาน [Google Cloud Console](https://console.cloud.google.com/) และสร้างโปรเจกต์ใหม่
2. ตรวจสอบให้มั่นใจว่าเครื่องคอมพิวเตอร์ของคุณมี `gcloud CLI` ติดตั้งและล็อกอินเรียบร้อยแล้ว
3. เปิดใช้งาน API ที่จำเป็นบน GCP Project:
   ```bash
   gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com
   ```
4. สร้าง **Artifact Registry Repository** บน GCP สำหรับจัดเก็บ Docker Image:
   ```bash
   gcloud artifacts repositories create gengar-bot-repo \
       --repository-format=docker \
       --location=asia-southeast1 \
       --description="Gengar Bot Docker Images"
   ```

---

## 🚀 2. ดีพลอยหลังบ้านด้วย GCP Cloud Run (Backend)

หลังบ้านถูกคอนเทนเนอร์ไรซ์ (Containerized) และดีพลอยเป็นบริการเซิร์ฟเวอร์เลสบน Cloud Run อย่างปลอดภัย:

1. แก้ไขค่าตัวแปรใน `Makefile` หัวข้อ **GCP Project Configuration** ให้ตรงกับของคุณ (เช่น `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_AR_REPO`)
2. ดีพลอยหลังบ้านผ่านสคริปต์อัตโนมัติ:
   ```bash
   make deploy-gcp-backend
   ```
   _คำสั่งนี้จะทำการ (1) ส่งซอร์สโค้ดไปบิวด์เป็นอิมเมจในระบบ Cloud Build และพุชขึ้น Artifact Registry และ (2) นำอิมเมจนั้นไปเปิดบริการเป็น Web Service บน GCP Cloud Run ทันที_

⚠️ **ข้อสังเกตสำคัญด้านความปลอดภัยและความเสถียร:**

- สคริปต์เปิดใช้งานตัวเลือก `--min-instances 1` โดยอัตโนมัติ เพื่อป้องกันไม่ให้ Cloud Run สั่งพักพรีเกรตสแตนบายเป็น 0 อินสแตนซ์ ส่งผลให้บอท Discord เชื่อมต่อระบบ WebSocket ออนไลน์และรับคำสั่งแชทได้รวดเร็วทันใจตลอด 24 ชั่วโมง!
- หลังจากการรันสำเร็จ คัดลอก URL ของ Cloud Run ที่ได้ (`https://gengar-leave-bot-735469781921.asia-southeast1.run.app`)
  - **วิธีดู URL หลังบ้านผ่าน CLI:** เรียกคำสั่งนี้เพื่อดึงลิงก์มาได้ทันที:
    ```bash
    gcloud run services describe gengar-leave-bot --region=asia-southeast1 --format="value(status.url)"
    ```

---

## ⚡ 3. ดีพลอยหน้าบ้านด้วย GCP Cloud Storage (Static Bucket)

เราจะใช้ Google Cloud Storage (GCS) ในการโฮสต์หน้าเว็บสแตติกแบบมีประสิทธิภาพสูงและประหยัดค่าใช้จ่าย:

1. สร้าง GCS Bucket ใหม่ขึ้นมาสำหรับโฮสต์หน้าเว็บสแตติก:
   ```bash
   gcloud storage buckets create gs://your-gengar-static-bucket-name --location=asia-southeast1
   ```
2. แก้ไขค่า `GCS_BUCKET_NAME` ในพารามิเตอร์ของ `Makefile` ให้ตรงกับชื่อ Bucket ของคุณ
3. อัปโหลดข้อมูลและภาพหน้าเว็บสแตติกทั้งหมดขึ้น Bucket:
   ```bash
   make deploy-gcp-frontend
   ```
4. กำหนดสิทธิ์ให้บุคคลภายนอกเข้าถึงไฟล์หน้าเว็บได้อย่างสาธารณะ (Public Read Access):
   - เปิดสิทธิ์ให้ถังเก็บเป็นสาธารณะ:
     ```bash
     gcloud storage buckets update gs://your-gengar-static-bucket-name --web-main-page-suffix=index.html
     ```
   - เพิ่มสิทธิ์อ่านทั่วไป (`allUsers` มีสิทธิ์เป็น `roles/storage.objectViewer`):
     ```bash
     gcloud storage buckets add-iam-policy-binding gs://your-gengar-static-bucket-name \
         --member=allUsers \
         --role=roles/storage.objectViewer
     ```
5. เปิดเข้าชมแดชบอร์ดของคุณได้ทันทีผ่านที่อยู่ GCS ลิงก์สากล:
   `https://gengar-static-bucket.storage.googleapis.com/index.html`

---

## 🔄 4. เชื่อมหน้าเว็บบอร์ดกับระบบหลังบ้าน

1. เปิดเข้าหน้าแดชบอร์ด GCS ของคุณ (`https://gengar-static-bucket.storage.googleapis.com/index.html`)
2. ที่ช่องอินพุต **"API Link"** เมนูมุมขวาบนของหน้าเว็บ -> นำ URL ของ GCP Cloud Run ที่คัดลอกไว้ในขั้นตอนที่ 2 มากรอกลงไป แล้วกด Enter
3. แผงควบคุมจะทำการเชื่อมโยง ดึงประวัติทีมงานลางาน และอัปเดตระบบพร้อมใช้งานร่วมกันแบบเรียลไทม์ 100% เรียบร้อยครับ! 😈👾

---

Invite Bot to discord
`https://discord.com/api/oauth2/authorize?client_id=1526990291863736320&permissions=0&scope=bot%20applications.commands`
