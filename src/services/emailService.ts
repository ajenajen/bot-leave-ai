import * as nodemailer from "nodemailer";
import { Leave } from "./dbService";

export class EmailService {
  private host: string;
  private port: number;
  private user: string;
  private pass: string;
  private from: string;
  private recipient: string;

  constructor() {
    this.host = process.env.SMTP_HOST || "";
    this.port = parseInt(process.env.SMTP_PORT || "587", 10);
    this.user = process.env.SMTP_USER || "";

    const rawPass = process.env.SMTP_PASS || "";
    this.pass = this.decodeBase64OrPlain(rawPass);

    this.from = process.env.SMTP_FROM || this.user;
    this.recipient = process.env.SMTP_TO || "";
  }

  private decodeBase64OrPlain(rawPass: string): string {
    if (!rawPass) return "";

    const trimmed = rawPass.trim();
    const base64Regex = /^[A-Za-z0-9+/]+={0,2}$/;
    if (trimmed.length % 4 !== 0 || !base64Regex.test(trimmed)) {
      return trimmed;
    }

    const decoded = Buffer.from(trimmed, "base64").toString("utf-8");
    const reencoded = Buffer.from(decoded, "utf-8")
      .toString("base64")
      .replace(/=+$/, "");
    const normalized = trimmed.replace(/=+$/, "");

    return reencoded === normalized ? decoded : trimmed;
  }

  /**
   * Checks if SMTP email dispatching is configured.
   */
  public isConfigured(): boolean {
    return !!(this.host && this.user && this.pass && this.recipient);
  }

  /**
   * Dispatches a structured JSON-bodied email to trigger the Microsoft Power Automate workflow.
   */
  public async sendLeaveEmail(leave: Leave): Promise<boolean> {
    if (!this.isConfigured()) {
      return false; // Silently bypass if not configured
    }

    const transporter = nodemailer.createTransport({
      host: this.host,
      port: this.port,
      secure: this.port === 465, // True for 465, false for other ports like 587
      auth: {
        user: this.user,
        pass: this.pass,
      },
      tls: {
        rejectUnauthorized: false, // Prevents certificate self-signed validation blocks
      },
    });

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
        startDateTime = `${leave.startDate}T09:00:00`;
        endDateTime = `${leave.startDate}T18:00:00`;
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

    const mailOptions = {
      from: `"${leave.displayName || "Gengar Bot"}" <${this.from}>`,
      to: this.recipient,
      subject: subject,
      text: JSON.stringify(jsonPayload, null, 2), // Send as raw JSON in plain text
    };

    try {
      const info = await transporter.sendMail(mailOptions);
      console.log("✅ [Email Dispatch] SMTP sendMail result:", info);
      return true;
    } catch (err: any) {
      console.error(
        "❌ [Email Dispatch] Failed to send leave JSON email via SMTP:",
        err?.message || err,
      );
      if (err?.response) {
        console.error("❌ [Email Dispatch] SMTP response:", err.response);
      }
      return false;
    }
  }
}

export const emailService = new EmailService();
export default emailService;
