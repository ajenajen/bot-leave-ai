import * as dotenv from "dotenv";
import { Leave } from "./dbService";

dotenv.config();

export class EmailService {
  private brevoApiKey: string;
  private brevoSenderEmail: string;
  private brevoRecipientEmail: string;

  constructor() {
    this.brevoApiKey = process.env.BREVO_API_KEY || "";
    this.brevoSenderEmail =
      process.env.BREVO_SENDER_EMAIL || process.env.SMTP_FROM || "";
    this.brevoRecipientEmail = process.env.SMTP_TO || ""; // Recipient stays the same
  }

  /**
   * Checks if email dispatching is configured (using Brevo API).
   */
  public isConfigured(): boolean {
    return !!(
      this.brevoApiKey &&
      this.brevoSenderEmail &&
      this.brevoRecipientEmail
    );
  }

  /**
   * Dispatches a structured JSON-bodied email via Brevo API to trigger Microsoft Power Automate workflow.
   */
  public async sendLeaveEmail(leave: Leave): Promise<boolean> {
    if (!this.isConfigured()) {
      return false; // Silently bypass if not configured
    }

    const subject = `[GengarLeaveBot] Leave Request - ${leave.displayName || leave.username}`;

    // Pre-calculate Outlook-friendly DateTime strings and All-Day flags to simplify Power Automate setup
    let startDateTime = "";
    let endDateTime = "";
    let isAllDay = false;

    if (leave.commandType === "/ลา") {
      if (leave.period === "ครึ่งวันเช้า") {
        startDateTime = `${leave.startDate}T09:00:00`;
        endDateTime = `${leave.startDate}T12:00:00`;
      } else if (leave.period === "ครึ่งวันหลัง") {
        startDateTime = `${leave.startDate}T13:00:00`;
        endDateTime = `${leave.startDate}T18:00:00`;
      } else {
        startDateTime = `${leave.startDate}T00:00:00`;
        const end = new Date(leave.startDate);
        end.setDate(end.getDate() + 1);
        const year = end.getFullYear();
        const month = String(end.getMonth() + 1).padStart(2, "0");
        const day = String(end.getDate()).padStart(2, "0");
        endDateTime = `${year}-${month}-${day}T00:00:00`;
        isAllDay = true;
      }
    } else {
      startDateTime = `${leave.startDate}T00:00:00`;
      const end = new Date(leave.endDate);
      end.setDate(end.getDate() + 1);
      const year = end.getFullYear();
      const month = String(end.getMonth() + 1).padStart(2, "0");
      const day = String(end.getDate()).padStart(2, "0");
      endDateTime = `${year}-${month}-${day}T00:00:00`;
      isAllDay = true;
    }

    // Compile leaves details as a raw JSON payload in the email body
    const jsonPayload = {
      id: leave.id,
      userId: leave.userId,
      username: leave.username,
      displayName: leave.displayName,
      commandType: leave.commandType,
      startDate: leave.startDate,
      endDate: leave.endDate,
      startDateTime,
      endDateTime,
      isAllDay,
      period: leave.period,
      leaveType: leave.leaveType,
      reason: leave.reason || "",
      email: leave.email || "none",
      createdAt: leave.createdAt,
    };

    const mailBody = JSON.stringify(jsonPayload, null, 2);

    try {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": this.brevoApiKey,
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: {
            name: leave.displayName || "Gengar Bot",
            email: this.brevoSenderEmail,
          },
          to: [
            {
              email: this.brevoRecipientEmail,
              name: "Leave System",
            },
          ],
          subject: subject,
          textContent: mailBody,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error(
          "❌ [Email Dispatch] Brevo API error:",
          response.status,
          errorData,
        );
        return false;
      }

      const result = await response.json();
      console.log("✅ [Email Dispatch] Brevo API response:", result);
      return true;
    } catch (err: any) {
      console.error(
        "❌ [Email Dispatch] Failed to send leave email via Brevo API:",
        err?.message || err,
      );
      console.error(
        "❌ [Email Dispatch] Full error:",
        JSON.stringify(err, null, 2),
      );
      return false;
    }
  }
}

export const emailService = new EmailService();
export default emailService;
