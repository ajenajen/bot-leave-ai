import * as dotenv from "dotenv";

// Load env BEFORE importing services
dotenv.config();

import { Leave } from "../src/services/dbService";
import { emailService } from "../src/services/emailService";

function decodeBase64AndTest(rawPass: string): [string, string] {
  if (!rawPass) return ["", "not set"];

  const trimmed = rawPass.trim();
  const base64Regex = /^[A-Za-z0-9+/]+={0,2}$/;

  if (trimmed.length % 4 !== 0 || !base64Regex.test(trimmed)) {
    return [trimmed, "not base64, using as plaintext"];
  }

  try {
    const decoded = Buffer.from(trimmed, "base64").toString("utf-8");
    const reencoded = Buffer.from(decoded, "utf-8")
      .toString("base64")
      .replace(/=+$/, "");
    const normalized = trimmed.replace(/=+$/, "");

    if (reencoded === normalized) {
      return [decoded, `base64 decoded (length: ${decoded.length})`];
    } else {
      return [trimmed, "base64 validation failed, using as plaintext"];
    }
  } catch (e: any) {
    return [trimmed, `decode error: ${e.message}`];
  }
}

async function run() {
  console.log("🔧 Running local SMTP email test...\n");

  console.log("📋 Step 1: Environment Variables");
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const from = process.env.SMTP_FROM;
  const to = process.env.SMTP_TO;
  const rawPass = process.env.SMTP_PASS;

  console.log("  SMTP_HOST:", host || "❌ not set");
  console.log("  SMTP_PORT:", port || "❌ not set");
  console.log("  SMTP_USER:", user || "❌ not set");
  console.log("  SMTP_FROM:", from || "(defaults to SMTP_USER)");
  console.log("  SMTP_TO:", to || "❌ not set");
  console.log(
    "  SMTP_PASS:",
    rawPass ? rawPass.substring(0, 30) + "..." : "❌ not set",
  );

  console.log("\n📋 Step 2: Decode SMTP_PASS");
  const [decodedPass, decodeStatus] = decodeBase64AndTest(rawPass || "");
  console.log("  Status:", decodeStatus);
  if (decodedPass) {
    console.log(
      "  ✅ Decoded password ready (length:",
      decodedPass.length,
      "chars)",
    );
  }

  console.log("\n📋 Step 3: Service Configuration Check");
  console.log("  emailService.isConfigured():", emailService.isConfigured());

  if (!emailService.isConfigured()) {
    console.log(
      "\n❌ Email service not configured. Check all required env vars are set.",
    );
    return;
  }

  console.log("\n📋 Step 4: Test Email Send");

  const testLeave: Leave = {
    id: "local-test-1",
    userId: "local-test-user",
    username: "local-test",
    displayName: "Local Test",
    commandType: "/ลา",
    startDate: "2026-07-17",
    endDate: "2026-07-17",
    period: "เต็มวัน",
    leaveType: "ลาพักร้อน",
    reason: "Local SMTP test",
    email: "local-test@example.com",
    createdAt: new Date().toISOString(),
  };

  try {
    console.log("  📤 Attempting to send test email...");
    const sent = await emailService.sendLeaveEmail(testLeave);
    if (sent) {
      console.log("  ✅ Email send result: SUCCESS\n");
      console.log("🎉 Email dispatch successful!");
    } else {
      console.log("  ❌ Email send result: FAILED\n");
      console.log("⚠️ Check the error logs above for more details.");
    }
  } catch (err) {
    console.error("  ❌ Exception during email send:", err);
  }
}

run().catch((e) => {
  console.error("Fatal error:", e);
  process.exit(1);
});

//npx tsx scripts/test-email.ts
