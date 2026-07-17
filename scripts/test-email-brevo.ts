import * as dotenv from "dotenv";
import { emailService } from "../src/services/emailService";

dotenv.config();

async function testBrevoEmail() {
  console.log("🚀 Testing Brevo email service...");
  console.log(
    "📧 Is configured:",
    emailService.isConfigured() ? "✅ Yes" : "❌ No",
  );

  if (!emailService.isConfigured()) {
    console.error(
      "❌ Email service not configured. Check environment variables:",
    );
    console.error("   - BREVO_API_KEY");
    console.error("   - BREVO_SENDER_EMAIL");
    console.error("   - SMTP_TO");
    process.exit(1);
  }

  // Create a test leave record
  const testLeave = {
    id: "test_" + Date.now(),
    userId: "123456",
    username: "testuser",
    displayName: "Test User",
    commandType: "/ลา" as const,
    startDate: "2026-07-17",
    endDate: "2026-07-17",
    period: "เต็มวัน",
    leaveType: "ลาป่วย",
    reason: "Test email from Brevo API",
    email: undefined,
    createdAt: new Date().toISOString(),
  };

  console.log("\n📤 Sending test email...");
  const result = await emailService.sendLeaveEmail(testLeave);

  if (result) {
    console.log("✅ Email sent successfully!");
  } else {
    console.log("❌ Email send failed. Check the logs above.");
    process.exit(1);
  }
}

testBrevoEmail().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
