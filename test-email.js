#!/usr/bin/env node
require("dotenv").config();

async function testBrevoEmail() {
  console.log("🚀 Testing Brevo API email service...\n");

  const brevoApiKey = process.env.BREVO_API_KEY;
  const brevoSenderEmail = process.env.BREVO_SENDER_EMAIL;
  const brevoRecipientEmail = process.env.SMTP_TO;

  console.log("📋 Configuration check:");
  console.log("   ✓ BREVO_API_KEY:", brevoApiKey ? "Set" : "❌ Missing");
  console.log("   ✓ BREVO_SENDER_EMAIL:", brevoSenderEmail || "❌ Missing");
  console.log("   ✓ SMTP_TO:", brevoRecipientEmail || "❌ Missing");

  if (!brevoApiKey || !brevoSenderEmail || !brevoRecipientEmail) {
    console.error("\n❌ Missing environment variables!");
    process.exit(1);
  }

  const mailBody = JSON.stringify(
    {
      id: "test_" + Date.now(),
      userId: "123456",
      username: "testuser",
      displayName: "Test User",
      commandType: "/ลา",
      startDate: "2026-07-17",
      endDate: "2026-07-17",
      startDateTime: "2026-07-17T09:00:00",
      endDateTime: "2026-07-17T18:00:00",
      isAllDay: false,
      period: "เต็มวัน",
      leaveType: "ลาป่วย",
      reason: "Test email from Brevo API",
      email: "none",
      createdAt: new Date().toISOString(),
    },
    null,
    2,
  );

  try {
    console.log("\n📤 Sending test email via Brevo API...");
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": brevoApiKey,
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: "Test User",
          email: brevoSenderEmail,
        },
        to: [
          {
            email: brevoRecipientEmail,
            name: "Leave System Test",
          },
        ],
        subject: "[GengarLeaveBot] Test Email via Brevo API",
        textContent: mailBody,
      }),
    });

    console.log(
      `\n📊 Response Status: ${response.status} ${response.statusText}`,
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("❌ Brevo API error:", errorData);
      process.exit(1);
    }

    const result = await response.json();
    console.log("✅ Email sent successfully!");
    console.log("📬 Message ID:", result.messageId || result.id);
    console.log("\n✨ Test completed successfully!");
  } catch (err) {
    console.error("❌ Test failed:", err.message);
    process.exit(1);
  }
}

testBrevoEmail();
