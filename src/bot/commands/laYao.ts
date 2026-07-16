import {
  ChatInputCommandInteraction,
  EmbedBuilder,
  SlashCommandBuilder,
} from "discord.js";
import { dbService } from "../../services/dbService";
import { msTeamsService } from "../../services/msTeamsService";
import {
  formatToThaiFriendly,
  getDurationDays,
  isDateBefore,
  parseDateString,
} from "../../utils/dateUtils";

// Slash Command Builder
export const data = new SlashCommandBuilder()
  .setName("ลายาว")
  .setDescription("ส่งคำลางานต่อเนื่องหลายวัน (บอทเกงการ์)")
  .addStringOption((option) =>
    option
      .setName("start-date")
      .setDescription("วันที่เริ่มต้นลางาน รูปแบบ DD/MM/YYYY (เช่น 15/07/2026)")
      .setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName("end-date")
      .setDescription(
        "วันที่สิ้นสุดการลา รูปแบบ DD/MM/YYYY (ต้องไม่ย้อนหลังวันเริ่ม)",
      )
      .setRequired(true),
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
 * Command Execution Handler
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  // 1. Defer the reply immediately to extend Discord's response timeout to 15 minutes!
  // This guarantees immunity against Cloud Run Cold Starts.
  try {
    await interaction.deferReply();
  } catch (deferErr) {
    console.error("❌ Failed to defer reply:", deferErr);
    return;
  }

  const startDateInput = interaction.options.getString("start-date", true);
  const endDateInput = interaction.options.getString("end-date", true);
  const leaveType = interaction.options.getString("type", true);
  const reason = interaction.options.getString("reason") || "";
  const email = interaction.options.getString("email") || undefined;

  // Log incoming command with full input data on execution entry
  console.log(
    `🤖 Command /ลายาว called by @${interaction.user.username} - Input: StartDate=${startDateInput}, EndDate=${endDateInput}, Type=${leaveType}, Reason="${reason}", Email=${email || "none"}`,
  );

  // 2. Validate Start Date
  const startParse = parseDateString(startDateInput);
  if (!startParse.isValid || !startParse.dateStr) {
    const errorEmbed = new EmbedBuilder()
      .setColor("#ef4444")
      .setTitle("❌ เกิดข้อผิดพลาดในวันที่เริ่มต้น")
      .setDescription(startParse.error || "รูปแบบวันที่ไม่ถูกต้อง")
      .setFooter({ text: "บอทลางานเกงการ์ 😈" });
    return interaction.editReply({ embeds: [errorEmbed] });
  }

  // 3. Validate End Date
  const endParse = parseDateString(endDateInput);
  if (!endParse.isValid || !endParse.dateStr) {
    const errorEmbed = new EmbedBuilder()
      .setColor("#ef4444")
      .setTitle("❌ เกิดข้อผิดพลาดในวันที่สิ้นสุด")
      .setDescription(endParse.error || "รูปแบบวันที่ไม่ถูกต้อง")
      .setFooter({ text: "บอทลางานเกงการ์ 😈" });
    return interaction.editReply({ embeds: [errorEmbed] });
  }

  const isoStart = startParse.dateStr;
  const isoEnd = endParse.dateStr;

  // 4. Ensure End Date is after or equal to Start Date
  if (isDateBefore(isoEnd, isoStart)) {
    const errorEmbed = new EmbedBuilder()
      .setColor("#ef4444")
      .setTitle("❌ วันที่ไม่ถูกต้อง")
      .setDescription(
        `วันที่สิ้นสุดการลา (${endDateInput}) จะต้องไม่ย้อนหลังกว่าวันที่เริ่มต้นลา (${startDateInput})`,
      )
      .setFooter({ text: "บอทลางานเกงการ์ 😈" });
    return interaction.editReply({ embeds: [errorEmbed] });
  }

  // 5. Enforce mandatory reason for ลากิจ and ลาอื่นๆ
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

  // 6. Fetch User Details
  const member = interaction.member;
  const displayName =
    member && "displayName" in member
      ? member.displayName
      : interaction.user.displayName;
  const username = interaction.user.username;
  const userId = interaction.user.id;

  try {
    // 6. Save Leave entry to database
    const addedLeave = await dbService.addLeave({
      userId,
      username,
      displayName,
      commandType: "/ลายาว",
      startDate: isoStart,
      endDate: isoEnd,
      period: "เต็มวัน", // Multi-day leaves defaults to full days
      leaveType,
      reason,
      email,
    });

    // Sync with MS Teams Calendar (graceful fallback if not configured)
    if (msTeamsService.isConfigured()) {
      try {
        const syncSuccess = await msTeamsService.addLeaveToCalendar(addedLeave);
        if (syncSuccess) {
          console.log(
            `✅ [MS Teams Sync] Calendar sync successful for leave ID: ${addedLeave.id}`,
          );
        } else {
          console.error(
            `❌ [MS Teams Sync] Calendar sync FAILED for leave ID: ${addedLeave.id}. Check Azure API permissions or logs.`,
          );
        }
      } catch (msErr) {
        console.error(
          `❌ [MS Teams Sync] Exception caught during calendar sync for leave ID: ${addedLeave.id}:`,
          msErr,
        );
      }
    } else {
      console.warn("⚠️ [MS Teams Sync] Skipping calendar sync: Microsoft 365 credentials are not configured (MS_TENANT_ID, MS_CLIENT_ID, or MS_CLIENT_SECRET is missing).");
    }

    // 7. Calculate duration in days
    const duration = getDurationDays(isoStart, isoEnd);
    const friendlyStart = formatToThaiFriendly(isoStart);
    const friendlyEnd = formatToThaiFriendly(isoEnd);

    // Color coordination based on leave type
    let embedColor = "#c084fc"; // Pinkish purple default for laYao
    if (leaveType === "ลาป่วย") embedColor = "#ef4444";
    else if (leaveType === "ลาพักร้อน") embedColor = "#2dd4bf";
    else if (leaveType === "ลากิจ") embedColor = "#fbbf24";

    const successEmbed = new EmbedBuilder()
      .setColor(embedColor as any)
      .setTitle("👾 บันทึกการลาต่อเนื่องสำเร็จ!")
      .setThumbnail(interaction.user.displayAvatarURL() || null)
      .addFields(
        {
          name: "👤 ผู้ลา",
          value: `**${displayName}** (@${username})`,
          inline: true,
        },
        { name: "🏷️ ประเภท", value: leaveType, inline: false },
        { name: "📅 วันที่เริ่มลา", value: friendlyStart, inline: false },
        { name: "📅 วันที่สิ้นสุด", value: friendlyEnd, inline: false },
        {
          name: "⏱️ ระยะเวลารวม",
          value: `**${duration} วัน** (เต็มวัน)`,
          inline: false,
        },
        { name: "💬 เหตุผลเพิ่มเติม", value: reason || "-", inline: false },
      )
      .setFooter({ text: "😈 ซิงก์เข้าระบบปฏิทินของทีมและแดชบอร์ดอัตโนมัติ" })
      .setTimestamp();

    await interaction.editReply({ embeds: [successEmbed] });
  } catch (err: any) {
    if (err?.code === 10062) return; // Silent return if interaction already expired globally

    console.error("Error saving leave from /ลายาว:", err);
    try {
      await interaction.editReply({
        content:
          "⚠️ มีข้อผิดพลาดในระบบฐานข้อมูล ไม่สามารถบันทึกวันลาได้ กรุณาติดต่อผู้ดูแลระบบ",
      });
    } catch (ignore) {}
  }
}
