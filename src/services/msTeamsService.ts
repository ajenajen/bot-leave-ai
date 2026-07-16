import { Leave } from "./dbService";

export class MsTeamsService {
  private tenantId: string;
  private clientId: string;
  private clientSecret: string;
  private groupId: string;
  private userId: string;
  private gengarCalendarId: string | null = null;

  constructor() {
    this.tenantId = process.env.MS_TENANT_ID || "";
    this.clientId = process.env.MS_CLIENT_ID || "";
    this.clientSecret = process.env.MS_CLIENT_SECRET || "";
    this.groupId = process.env.MS_GROUP_ID || "";
    this.userId = process.env.MS_USER_ID || "";
  }

  public isConfigured(): boolean {
    return !!(this.tenantId && this.clientId && this.clientSecret);
  }

  private async getAccessToken(): Promise<string | null> {
    if (!this.isConfigured()) return null;

    const url = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;
    const params = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    });

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });

      if (!response.ok) throw new Error(`Status ${response.status}`);
      const data = await response.json() as { access_token: string };
      return data.access_token || null;
    } catch (err) {
      console.error("❌ [MS Teams Sync] Auth Token acquisition failed:", err);
      return null;
    }
  }

  private async getOrCreateGengarCalendar(token: string): Promise<string | null> {
    if (!this.userId) return null;
    if (this.gengarCalendarId) return this.gengarCalendarId;

    const getCalendarsUrl = `https://graph.microsoft.com/v1.0/users/${this.userId}/calendars`;

    try {
      const response = await fetch(getCalendarsUrl, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error(`List calendars status: ${response.status}`);

      const data = await response.json() as { value: { id: string; name: string }[] };
      const calendars = data.value || [];
      const targetCalendarName = process.env.MS_CALENDAR_NAME || "Gengar Team Leaves";
      const existing = calendars.find((cal) => cal.name === targetCalendarName);

      if (existing) {
        this.gengarCalendarId = existing.id;
        return existing.id;
      }

      const createResponse = await fetch(getCalendarsUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: targetCalendarName,
          color: "lightPurple",
        }),
      });

      if (!createResponse.ok) {
        const errText = await createResponse.text();
        throw new Error(`Create calendar error: ${errText}`);
      }

      const newCalendar = await createResponse.json() as { id: string };
      this.gengarCalendarId = newCalendar.id;
      return newCalendar.id;
    } catch (err) {
      console.error("❌ [MS Teams Sync] Failed to retrieve or auto-create calendar:", err);
      return null;
    }
  }

  public async preWarm(): Promise<void> {
    if (!this.isConfigured() || !this.userId) return;
    try {
      const token = await this.getAccessToken();
      if (token) {
        await this.getOrCreateGengarCalendar(token);
      }
    } catch (err) {
      // Quietly ignore pre-warm failures on boot
    }
  }

  public async addLeaveToCalendar(leave: Leave): Promise<boolean> {
    if (!this.isConfigured()) return false;

    const token = await this.getAccessToken();
    if (!token) return false;

    let url = "";

    if (leave.email) {
      url = `https://graph.microsoft.com/v1.0/users/${leave.email}/calendar/events`;
    } else if (this.userId) {
      const calendarId = await this.getOrCreateGengarCalendar(token);
      if (!calendarId) return false;
      url = `https://graph.microsoft.com/v1.0/users/${this.userId}/calendars/${calendarId}/events`;
    } else if (this.groupId) {
      url = `https://graph.microsoft.com/v1.0/groups/${this.groupId}/calendar/events`;
    } else {
      return false;
    }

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

    const subject = `${leave.displayName || leave.username} - ${leave.leaveType} (${leave.commandType})`;
    const bodyContent = `
      <h3>Leave Request Recorded</h3>
      <p><strong>Employee:</strong> ${leave.displayName} (@${leave.username})</p>
      <p><strong>Type:</strong> ${leave.leaveType}</p>
      <p><strong>Duration:</strong> ${leave.commandType === "/ลา" ? leave.period : "Multi-day Leave"}</p>
      <p><strong>Reason:</strong> ${leave.reason || "-"}</p>
    `;

    const eventPayload: any = {
      subject,
      body: {
        contentType: "HTML",
        content: bodyContent.trim(),
      },
      start: {
        dateTime: startDateTime,
        timeZone: "SE Asia Standard Time",
      },
      end: {
        dateTime: endDateTime,
        timeZone: "SE Asia Standard Time",
      },
      isAllDay,
      showAs: "oof",
    };

    const groupEmail = process.env.MS_GROUP_EMAIL || "";
    if (groupEmail) {
      eventPayload.attendees = [
        {
          emailAddress: {
            address: groupEmail,
            name: "Team Leaves Group"
          },
          type: "required"
        }
      ];
    }

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventPayload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Graph API status ${response.status}: ${errorText}`);
      }

      return true;
    } catch (err) {
      console.error("❌ [MS Teams Sync] Failed to post leave event:", err);
      return false;
    }
  }
}

export const msTeamsService = new MsTeamsService();
export default msTeamsService;
