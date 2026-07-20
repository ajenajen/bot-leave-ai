import {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  EmbedBuilder,
  SlashCommandBuilder,
} from "discord.js";
import { dbService } from "../../services/dbService";
import { emailService } from "../../services/emailService";
import {
  formatToThaiFriendly,
  getAutocompleteSuggestions,
  parseDateString,
} from "../../utils/dateUtils";

// Slash Command Builder
export const data = new SlashCommandBuilder()
  .setName("ลา")
  .setDescription("ส่งคำลางานระยะสั้น 1 วัน หรือครึ่งวัน (บอทเกงการ์)")
  .addStringOption((option) =>
    option
      .setName("date")
      .setDescription(
        "วันที่ต้องการลา รูปแบบ DD/MM/YYYY (เช่น 15/07/2026) หรือเลือกจากวันแนะนำ",
      )
      .setRequired(true)
      .setAutocomplete(true),
  )
  .addStringOption((option) =>
    option
      .setName("period")
      .setDescription("ช่วงเวลาที่ต้องการลา")
      .setRequired(true)
      .addChoices(
        { name: "เต็มวัน (09:00 - 18:00)", value: "เต็มวัน" },
        { name: "ครึ่งวันเช้า (09:00 - 12:00)", value: "ครึ่งวันเช้า" },
        { name: "ครึ่งวันหลัง (13:00 - 18:00)", value: "ครึ่งวันหลัง" },
      ),
  )
  .addStringOption((option) =>
    option
      .setName("type")
      .setDescription("ประเภทของการลา")
      .setRequired(true)
      .addChoices(
        { name: "ลาป่วย", value: "ลาป่วย" },
        { name: "ลาพักร้อน", value: "ลาพักร้อน" },
        { name: "ลากิจ", value: "ลากิจ" },
        { name: "ลาอบรม", value: "ลาอบรม" },
        { name: "ลาอื่นๆ", value: "ลาอื่นๆ" },
      ),
  )
  .addStringOption((option) =>
    option
      .setName("reason")
      .setDescription("เหตุผลเพิ่มเติม หรือหมายเหตุที่ชัดเจน")
      .setRequired(false),
  )
  .addStringOption((option) =>
    option
      .setName("email")
      .setDescription(
        "อีเมลบริษัท เพื่อบันทึกวันลาเข้าปฏิทิน Outlook ส่วนตัวของคุณโดยตรง (ระบุหรือไม่ก็ได้)",
      )
      .setRequired(false),
  );

/**
 * Handle Autocomplete queries for the 'date' option
 */
export async function autocomplete(interaction: AutocompleteInteraction) {
  const focusedValue = interaction.options.getFocused();
  const suggestions = getAutocompleteSuggestions();

  // Filter suggestions based on user input
  const filtered = suggestions.filter(
    (choice) =>
      choice.name.includes(focusedValue) || choice.value.includes(focusedValue),
  );

  // Return max 25 choices (Discord limit)
  await interaction.respond(filtered.slice(0, 25));
}

/**
 * Command Execution Handler
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  // 1. Defer the reply immediately to extend Discord's response timeout from 3 seconds to 15 minutes!
  // This guarantees immunity against Cloud Run Cold Starts.
  try {
    await interaction.deferReply();
  } catch (deferErr: any) {
    // If interaction is already expired/aborted, there's nothing we can do
    if (deferErr?.name === "AbortError" || deferErr?.code === 10062) {
      console.warn(
        "⚠️ Interaction expired before deferReply:",
        deferErr.message,
      );
      return;
    }
    console.error("❌ Failed to defer reply:", deferErr);
    return;
  }

  const dateInput = interaction.options.getString("date", true);
  const period = interaction.options.getString("period", true);
  const leaveType = interaction.options.getString("type", true);
  const reason = interaction.options.getString("reason") || "";
  const email = interaction.options.getString("email") || undefined;

  // Log incoming command with full input data on execution entry
  console.log(
    `🤖 Command /ลา called by @${interaction.user.username} - Input: Date=${dateInput}, Period=${period}, Type=${leaveType}, Reason="${reason}", Email=${email || "none"}`,
  );

  // 2. Validate Date input
  const parseResult = parseDateString(dateInput);
  if (!parseResult.isValid || !parseResult.dateStr) {
    const errorEmbed = new EmbedBuilder()
      .setColor("#ef4444") // Red
      .setTitle("❌ เกิดข้อผิดพลาดในการกรอกข้อมูล")
      .setDescription(parseResult.error || "รูปแบบวันที่ไม่ถูกต้อง")
      .setFooter({ text: "บอทลางานเกงการ์ 😈" });

    return interaction.editReply({ embeds: [errorEmbed] });
  }

  const isoDate = parseResult.dateStr;

  // 3. Enforce mandatory reason for ลากิจ and ลาอื่นๆ
  if ((leaveType === "ลากิจ" || leaveType === "ลาอื่นๆ") && !reason.trim()) {
    const errorEmbed = new EmbedBuilder()
      .setColor("#ef4444")
      .setTitle("❌ จำเป็นต้องระบุเหตุผลการลา")
      .setDescription(
        `สำหรับการลาประเภท **"${leaveType}"** คุณจำเป็นต้องระบุเหตุผลประกอบการลาที่ชัดเจนในช่อง reason ด้วยครับ 😈`,
      )
      .setFooter({ text: "บอทลางานเกงการ์ 😈" });

    return interaction.editReply({ embeds: [errorEmbed] });
  }

  // 4. Fetch User Details
  const member = interaction.member;
  const displayName =
    member && "displayName" in member
      ? member.displayName
      : interaction.user.displayName;
  const username = interaction.user.username;
  const userId = interaction.user.id;

  // 5. Check for duplicate leave
  const duplicateLeave = await dbService.checkDuplicateLeave(
    userId,
    isoDate,
    isoDate,
    leaveType,
  );

  if (duplicateLeave) {
    const friendlyDuplicateDate = formatToThaiFriendly(
      duplicateLeave.startDate,
    );
    const duplicateEmbed = new EmbedBuilder()
      .setColor("#f97316") // Orange warning
      .setTitle("⚠️ การลาซ้ำ!")
      .setDescription(
        `คุณมีการลา**${leaveType}**ในวัน**${friendlyDuplicateDate}**แล้ว\n\n❌ ไม่สามารถลาซ้ำวันเดิมและประเภทเดียวกันได้`,
      )
      .addFields(
        { name: "📅 วันที่มีการลาสอบแล้ว", value: friendlyDuplicateDate },
        { name: "🏷️ ประเภท", value: duplicateLeave.leaveType },
        { name: "⏱️ ช่วงเวลา", value: duplicateLeave.period },
      )
      .setFooter({ text: "บอทลางานเกงการ์ 😈" });

    return interaction.editReply({ embeds: [duplicateEmbed] });
  }

  try {
    // 6. Save Leave entry to database
    const addedLeave = await dbService.addLeave({
      userId,
      username,
      displayName,
      commandType: "/ลา",
      startDate: isoDate,
      endDate: isoDate,
      period,
      leaveType,
      reason,
      email,
    });

    // Dispatch structured JSON email to trigger Power Automate Workflow (graceful fallback if not configured)
    if (emailService.isConfigured()) {
      try {
        const emailSent = await emailService.sendLeaveEmail(addedLeave);
        if (emailSent) {
          console.log(
            `✅ [Email Dispatch] Structured JSON email sent successfully for leave ID: ${addedLeave.id}`,
          );
        } else {
          console.error(
            `❌ [Email Dispatch] Email dispatch FAILED for leave ID: ${addedLeave.id}. Check BREVO_API_KEY, BREVO_SENDER_EMAIL, and SMTP_TO.`,
          );
        }
      } catch (emailErr) {
        console.error(
          `❌ [Email Dispatch] Exception caught during email dispatch for leave ID: ${addedLeave.id}:`,
          emailErr,
        );
      }
    } else {
      const missingKeys: string[] = [];
      if (!process.env.SMTP_HOST) missingKeys.push("SMTP_HOST");
      if (!process.env.SMTP_USER) missingKeys.push("SMTP_USER");
      if (!process.env.SMTP_PASS) missingKeys.push("SMTP_PASS");
      if (!process.env.SMTP_TO) missingKeys.push("SMTP_TO");
      console.warn(
        `⚠️ [Email Dispatch] Skipping email dispatch: SMTP is not configured. Missing keys: ${missingKeys.join(", ")}`,
      );
    }

    const [year, month, day] = isoDate.split("-");
    const formattedDate = `${day}/${month}/${year}`;

    // Define color based on leave type
    const getLeaveTypeColor = (type: string): `#${string}` => {
      switch (type) {
        case "ลาป่วย":
          return "#ef4444"; // Red
        case "ลาพักร้อน":
          return "#3b82f6"; // Blue
        case "ลากิจ":
          return "#f59e0b"; // Amber/Orange
        case "ลาอบรม":
          return "#10b981"; // Green
        case "ลาอื่นๆ":
          return "#6b7280"; // Gray
        default:
          return "#8b5cf6"; // Purple (fallback)
      }
    };

    const getLeaveTypeEmoji = (type: string): string => {
      switch (type) {
        case "ลาป่วย":
          return "🤧";
        case "ลาพักร้อน":
          return "🏖️";
        case "ลากิจ":
          return "📋";
        case "ลาอบรม":
          return "📚";
        case "ลาอื่นๆ":
          return "❓";
        default:
          return "📝";
      }
    };

    const successEmbed = new EmbedBuilder()
      .setColor(getLeaveTypeColor(leaveType))
      .setTitle(`✅ บันทึกข้อมูลการลาเรียบร้อยแล้ว!`)
      .setDescription(
        `${getLeaveTypeEmoji(leaveType)} การลา**${leaveType}**ของคุณบันทึกเข้าระบบแล้ว`,
      )
      .addFields(
        {
          name: "👤 ผู้ขอลา",
          value: `${displayName} (@${username})`,
          inline: true,
        },
        { name: "📆 วันที่", value: formattedDate, inline: true },
        { name: "⏱️ ช่วงเวลา", value: period, inline: false },
        { name: "🏷️ ประเภท", value: leaveType, inline: true },
        {
          name: "📝 เหตุผล",
          value: reason || "ไม่มี",
          inline: true,
        },
      )
      .setFooter({
        text: "🕒 ระบบกำลังสร้างกิจกรรมบนปฏิทินกลาง ใช้เวลาประมาณ 5 นาที | อย่าลืมลาในระบบ HR ด้วย",
      })
      .setTimestamp();

    try {
      await interaction.editReply({ embeds: [successEmbed] });
    } catch (editErr: any) {
      if (editErr?.name === "AbortError" || editErr?.code === 10062) {
        console.warn(
          "⚠️ Could not send success message (interaction expired):",
          editErr.message,
        );
      } else {
        console.error("Error sending success response:", editErr);
      }
    }
  } catch (err: any) {
    if (err?.code === 10062 || err?.name === "AbortError") {
      console.warn("⚠️ Interaction expired during processing:", err.message);
      return;
    }

    console.error("Error saving leave from /ลา:", err);
    try {
      await interaction.editReply({
        content:
          "⚠️ มีข้อผิดพลาดในระบบฐานข้อมูล ไม่สามารถบันทึกวันลาได้ กรุณาติดต่อผู้ดูแลระบบ",
      });
    } catch (editErr: any) {
      if (editErr?.name !== "AbortError" && editErr?.code !== 10062) {
        console.error("Failed to send error message:", editErr);
      }
    }
  }
}
