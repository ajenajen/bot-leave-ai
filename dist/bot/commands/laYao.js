"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.data = void 0;
exports.execute = execute;
const discord_js_1 = require("discord.js");
const dbService_1 = require("../../services/dbService");
const emailService_1 = require("../../services/emailService");
const dateUtils_1 = require("../../utils/dateUtils");
// Slash Command Builder
exports.data = new discord_js_1.SlashCommandBuilder()
    .setName("ลายาว")
    .setDescription("ส่งคำลางานต่อเนื่องหลายวัน (บอทเกงการ์)")
    .addStringOption((option) => option
    .setName("start-date")
    .setDescription("วันที่เริ่มต้นลางาน รูปแบบ DD/MM/YYYY (เช่น 15/07/2026)")
    .setRequired(true))
    .addStringOption((option) => option
    .setName("end-date")
    .setDescription("วันที่สิ้นสุดการลา รูปแบบ DD/MM/YYYY (ต้องไม่ย้อนหลังวันเริ่ม)")
    .setRequired(true))
    .addStringOption((option) => option
    .setName("type")
    .setDescription("ประเภทของการลา")
    .setRequired(true)
    .addChoices({ name: "ลาป่วย", value: "ลาป่วย" }, { name: "ลาพักร้อน", value: "ลาพักร้อน" }, { name: "ลากิจ", value: "ลากิจ" }, { name: "ลาอบรม", value: "ลาอบรม" }, { name: "ลาอื่นๆ", value: "ลาอื่นๆ" }))
    .addStringOption((option) => option
    .setName("reason")
    .setDescription("เหตุผลเพิ่มเติม หรือหมายเหตุที่ชัดเจน")
    .setRequired(false))
    .addStringOption((option) => option
    .setName("email")
    .setDescription("อีเมลบริษัท เพื่อบันทึกวันลาเข้าปฏิทิน Outlook ส่วนตัวของคุณโดยตรง (ระบุหรือไม่ก็ได้)")
    .setRequired(false));
/**
 * Command Execution Handler
 */
async function execute(interaction) {
    // 1. Defer the reply immediately to extend Discord's response timeout to 15 minutes!
    // This guarantees immunity against Cloud Run Cold Starts.
    try {
        await interaction.deferReply();
    }
    catch (deferErr) {
        // If interaction is already expired/aborted, there's nothing we can do
        if (deferErr?.name === "AbortError" || deferErr?.code === 10062) {
            console.warn("⚠️ Interaction expired before deferReply:", deferErr.message);
            return;
        }
        console.error("❌ Failed to defer reply:", deferErr);
        return;
    }
    const startDateInput = interaction.options.getString("start-date", true);
    const endDateInput = interaction.options.getString("end-date", true);
    const leaveType = interaction.options.getString("type", true);
    const reason = interaction.options.getString("reason") || "";
    const email = interaction.options.getString("email") || undefined;
    // Log incoming command with full input data on execution entry
    console.log(`🤖 Command /ลายาว called by @${interaction.user.username} - Input: StartDate=${startDateInput}, EndDate=${endDateInput}, Type=${leaveType}, Reason="${reason}", Email=${email || "none"}`);
    // 2. Validate Start Date
    const startParse = (0, dateUtils_1.parseDateString)(startDateInput);
    if (!startParse.isValid || !startParse.dateStr) {
        const errorEmbed = new discord_js_1.EmbedBuilder()
            .setColor("#ef4444")
            .setTitle("❌ เกิดข้อผิดพลาดในวันที่เริ่มต้น")
            .setDescription(startParse.error || "รูปแบบวันที่ไม่ถูกต้อง")
            .setFooter({ text: "บอทลางานเกงการ์ 😈" });
        return interaction.editReply({ embeds: [errorEmbed] });
    }
    // 3. Validate End Date
    const endParse = (0, dateUtils_1.parseDateString)(endDateInput);
    if (!endParse.isValid || !endParse.dateStr) {
        const errorEmbed = new discord_js_1.EmbedBuilder()
            .setColor("#ef4444")
            .setTitle("❌ เกิดข้อผิดพลาดในวันที่สิ้นสุด")
            .setDescription(endParse.error || "รูปแบบวันที่ไม่ถูกต้อง")
            .setFooter({ text: "บอทลางานเกงการ์ 😈" });
        return interaction.editReply({ embeds: [errorEmbed] });
    }
    const isoStart = startParse.dateStr;
    const isoEnd = endParse.dateStr;
    // 4. Ensure End Date is after or equal to Start Date
    if ((0, dateUtils_1.isDateBefore)(isoEnd, isoStart)) {
        const errorEmbed = new discord_js_1.EmbedBuilder()
            .setColor("#ef4444")
            .setTitle("❌ วันที่ไม่ถูกต้อง")
            .setDescription(`วันที่สิ้นสุดการลา (${endDateInput}) จะต้องไม่ย้อนหลังกว่าวันที่เริ่มต้นลา (${startDateInput})`)
            .setFooter({ text: "บอทลางานเกงการ์ 😈" });
        return interaction.editReply({ embeds: [errorEmbed] });
    }
    // 5. Enforce mandatory reason for ลากิจ and ลาอื่นๆ
    if ((leaveType === "ลากิจ" || leaveType === "ลาอื่นๆ") && !reason.trim()) {
        const errorEmbed = new discord_js_1.EmbedBuilder()
            .setColor("#ef4444")
            .setTitle("❌ จำเป็นต้องระบุเหตุผลการลา")
            .setDescription(`สำหรับการลาประเภท **"${leaveType}"** คุณจำเป็นต้องระบุเหตุผลประกอบการลาที่ชัดเจนในช่อง reason ด้วยครับ 😈`)
            .setFooter({ text: "บอทลางานเกงการ์ 😈" });
        return interaction.editReply({ embeds: [errorEmbed] });
    }
    // 6. Fetch User Details
    const member = interaction.member;
    const displayName = member && "displayName" in member
        ? member.displayName
        : interaction.user.displayName;
    const username = interaction.user.username;
    const userId = interaction.user.id;
    // 7. Check for duplicate leave (overlapping dates with same type)
    const duplicateLeave = await dbService_1.dbService.checkDuplicateLeave(userId, isoStart, isoEnd, leaveType);
    if (duplicateLeave) {
        const friendlyDuplicateStart = (0, dateUtils_1.formatToThaiFriendly)(duplicateLeave.startDate);
        const friendlyDuplicateEnd = (0, dateUtils_1.formatToThaiFriendly)(duplicateLeave.endDate);
        const duplicateEmbed = new discord_js_1.EmbedBuilder()
            .setColor("#f97316") // Orange warning
            .setTitle("⚠️ การลาซ้ำ!")
            .setDescription(`คุณมีการลา**${leaveType}**ในช่วงเวลาที่ทับซ้อนกันแล้ว\n\n❌ ไม่สามารถลาซ้ำในวันเดิมหรือช่วงเวลาที่ทับซ้อนกับประเภทเดียวกันได้`)
            .addFields({
            name: "📅 วันที่มีการลาสอบแล้ว",
            value: duplicateLeave.startDate === duplicateLeave.endDate
                ? friendlyDuplicateStart
                : `${friendlyDuplicateStart} ถึง ${friendlyDuplicateEnd}`,
        }, { name: "🏷️ ประเภท", value: duplicateLeave.leaveType })
            .setFooter({ text: "บอทลางานเกงการ์ 😈" });
        return interaction.editReply({ embeds: [duplicateEmbed] });
    }
    try {
        // 8. Save Leave entry to database
        const addedLeave = await dbService_1.dbService.addLeave({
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
        // Dispatch structured JSON email to trigger Power Automate Workflow (graceful fallback if not configured)
        if (emailService_1.emailService.isConfigured()) {
            try {
                const emailSent = await emailService_1.emailService.sendLeaveEmail(addedLeave);
                if (emailSent) {
                    console.log(`✅ [Email Dispatch] Structured JSON email sent successfully for leave ID: ${addedLeave.id}`);
                }
                else {
                    console.error(`❌ [Email Dispatch] Email dispatch FAILED for leave ID: ${addedLeave.id}. Check your SMTP credentials.`);
                }
            }
            catch (emailErr) {
                console.error(`❌ [Email Dispatch] Exception caught during email dispatch for leave ID: ${addedLeave.id}:`, emailErr);
            }
        }
        else {
            const missingKeys = [];
            if (!process.env.SMTP_HOST)
                missingKeys.push("SMTP_HOST");
            if (!process.env.SMTP_USER)
                missingKeys.push("SMTP_USER");
            if (!process.env.SMTP_PASS)
                missingKeys.push("SMTP_PASS");
            if (!process.env.SMTP_TO)
                missingKeys.push("SMTP_TO");
            console.warn(`⚠️ [Email Dispatch] Skipping email dispatch: SMTP is not configured. Missing keys: ${missingKeys.join(", ")}`);
        }
        // 7. Calculate duration in days
        const duration = (0, dateUtils_1.getDurationDays)(isoStart, isoEnd);
        const friendlyStart = (0, dateUtils_1.formatToThaiFriendly)(isoStart);
        const friendlyEnd = (0, dateUtils_1.formatToThaiFriendly)(isoEnd);
        // Color coordination based on leave type
        let embedColor = "#c084fc"; // Pinkish purple default for laYao
        if (leaveType === "ลาป่วย")
            embedColor = "#ef4444";
        else if (leaveType === "ลาพักร้อน")
            embedColor = "#2dd4bf";
        else if (leaveType === "ลากิจ")
            embedColor = "#fbbf24";
        const successEmbed = new discord_js_1.EmbedBuilder()
            .setColor(embedColor)
            .setTitle("👾 บันทึกการลาต่อเนื่องสำเร็จ!")
            .setThumbnail(interaction.user.displayAvatarURL() || null)
            .addFields({
            name: "👤 ผู้ลา",
            value: `**${displayName}** (@${username})`,
            inline: true,
        }, { name: "🏷️ ประเภท", value: leaveType, inline: false }, { name: "📅 วันที่เริ่มลา", value: friendlyStart, inline: true }, { name: "📅 วันที่สิ้นสุด", value: friendlyEnd, inline: true }, {
            name: "⏱️ ระยะเวลารวม",
            value: `**${duration} วัน** (เต็มวัน)`,
            inline: false,
        }, { name: "💬 เหตุผลเพิ่มเติม", value: reason || "-", inline: false })
            .setDescription("⚠️ **อย่าลืมลาในระบบ HR ด้วยนะ!**")
            .setFooter({ text: "😈 ซิงก์เข้าระบบปฏิทินของทีมและแดชบอร์ดอัตโนมัติ" })
            .setTimestamp();
        try {
            await interaction.editReply({ embeds: [successEmbed] });
        }
        catch (editErr) {
            if (editErr?.name === "AbortError" || editErr?.code === 10062) {
                console.warn("⚠️ Could not send success message (interaction expired):", editErr.message);
            }
            else {
                console.error("Error sending success response:", editErr);
            }
        }
    }
    catch (err) {
        if (err?.code === 10062 || err?.name === "AbortError") {
            console.warn("⚠️ Interaction expired during processing:", err.message);
            return;
        }
        console.error("Error saving leave from /ลายาว:", err);
        try {
            await interaction.editReply({
                content: "⚠️ มีข้อผิดพลาดในระบบฐานข้อมูล ไม่สามารถบันทึกวันลาได้ กรุณาติดต่อผู้ดูแลระบบ",
            });
        }
        catch (editErr) {
            if (editErr?.name !== "AbortError" && editErr?.code !== 10062) {
                console.error("Failed to send error message:", editErr);
            }
        }
    }
}
