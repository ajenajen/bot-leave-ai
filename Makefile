# Gengar Leave Bot GCP Automation Makefile

.PHONY: install dev test build deploy-gcp-backend deploy-gcp-frontend start help

# GCP Project Configuration (Change these to match your GCP project)
GCP_PROJECT_ID ?= inno-sandbox-bib
GCP_REGION ?= asia-southeast1
GCP_AR_REPO ?= gengar-bot-repo
IMAGE_NAME ?= gengar-leave-bot
GCS_BUCKET_NAME ?= gengar-static-bucket
LEAVE_DATA_BUCKET ?= gengar-leave-data
LEAVE_DATA_MOUNT_PATH ?= /leave-data

# Display available commands
help:
	@echo "=========================================================="
	@echo "😈 Gengar Leave Bot GCP Automation Shortcuts 😈"
	@echo "=========================================================="
	@echo "👉 make install               : Install all NPM dependencies"
	@echo "👉 make dev                   : Start local Express server and Discord bot"
	@echo "👉 make test                  : Execute Jest unit and integration tests"
	@echo "👉 make build                 : Compile TypeScript source files to /dist"
	@echo "👉 make deploy-gcp-backend    : Build & Deploy backend container to GCP Cloud Run"
	@echo "👉 make deploy-gcp-frontend   : Upload static dashboard files to GCP GCS Static Bucket"
	@echo "=========================================================="
	@echo "Current Settings:"
	@echo "Project ID : $(GCP_PROJECT_ID)"
	@echo "Region     : $(GCP_REGION)"
	@echo "AR Repo    : $(GCP_AR_REPO)"
	@echo "GCS Bucket : gs://$(GCS_BUCKET_NAME)"
	@echo "Leave Data : gs://$(LEAVE_DATA_BUCKET) -> $(LEAVE_DATA_MOUNT_PATH)"
	@echo "=========================================================="

install:
	npm install --silent

dev:
	npm run dev

test:
	npm run test

build:
	npm run build

start:
	npm run start

deploy-gcp-backend:
	@echo "🏗️ [GCP] Building and pushing Docker container to Artifact Registry via Cloud Build..."
	gcloud config set project $(GCP_PROJECT_ID)
	gcloud builds submit --tag $(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT_ID)/$(GCP_AR_REPO)/$(IMAGE_NAME):latest .
	
	@echo "🚀 [GCP] Deploying container to GCP Cloud Run..."
	@echo "💡 Note: --min-instances=1 is required to keep Gengar Discord bot WebSocket connection alive."
	gcloud run deploy $(IMAGE_NAME) \
		--image $(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT_ID)/$(GCP_AR_REPO)/$(IMAGE_NAME):latest \
		--region $(GCP_REGION) \
		--platform managed \
		--allow-unauthenticated \
		--min-instances 1 \
		--add-volume name=leave-data,type=cloud-storage,bucket=$(LEAVE_DATA_BUCKET) \
		--add-volume-mount volume=leave-data,mount-path=$(LEAVE_DATA_MOUNT_PATH) \
		--update-env-vars DB_PATH=$(LEAVE_DATA_MOUNT_PATH)/leaves.json \
		--port 8080

deploy-gcp-frontend:
	@echo "🪣 [GCP] Syncing static files in src/server/public to Google Cloud Storage Bucket..."
	gcloud storage rsync src/server/public gs://$(GCS_BUCKET_NAME) --recursive
	
	@echo "✅ [GCP] Upload completed. Make sure you set your GCS Bucket permissions to public-read"
	@echo "👉 To make the bucket public, run: gcloud storage buckets update gs://$(GCS_BUCKET_NAME) --web-main-page-suffix=index.html"
