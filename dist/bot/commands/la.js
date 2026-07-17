"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.data = void 0;
exports.autocomplete = autocomplete;
exports.execute = execute;
const discord_js_1 = require("discord.js");
const dbService_1 = require("../../services/dbService");
const emailService_1 = require("../../services/emailService");
const dateUtils_1 = require("../../utils/dateUtils");
// Slash Command Builder
exports.data = new discord_js_1.SlashCommandBuilder()
    .setName("ลา")
    .setDescription("ส่งคำลางานระยะสั้น 1 วัน หรือครึ่งวัน (บอทเกงการ์)")
    .addStringOption((option) => option
    .setName("date")
    .setDescription("วันที่ต้องการลา รูปแบบ DD/MM/YYYY (เช่น 15/07/2026) หรือเลือกจากวันแนะนำ")
    .setRequired(true)
    .setAutocomplete(true))
    .addStringOption((option) => option
    .setName("period")
    .setDescription("ช่วงเวลาที่ต้องการลา")
    .setRequired(true)
    .addChoices({ name: "เต็มวัน (09:00 - 18:00)", value: "เต็มวัน" }, { name: "ครึ่งวันเช้า (09:00 - 12:00)", value: "ครึ่งวันเช้า" }, { name: "ครึ่งวันหลัง (13:00 - 18:00)", value: "ครึ่งวันหลัง" }))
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
 * Handle Autocomplete queries for the 'date' option
 */
async function autocomplete(interaction) {
    const focusedValue = interaction.options.getFocused();
    const suggestions = (0, dateUtils_1.getAutocompleteSuggestions)();
    // Filter suggestions based on user input
    const filtered = suggestions.filter((choice) => choice.name.includes(focusedValue) || choice.value.includes(focusedValue));
    // Return max 25 choices (Discord limit)
    await interaction.respond(filtered.slice(0, 25));
}
/**
 * Command Execution Handler
 */
async function execute(interaction) {
    // 1. Defer the reply immediately to extend Discord's response timeout from 3 seconds to 15 minutes!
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
    const dateInput = interaction.options.getString("date", true);
    const period = interaction.options.getString("period", true);
    const leaveType = interaction.options.getString("type", true);
    const reason = interaction.options.getString("reason") || "";
    const email = interaction.options.getString("email") || undefined;
    // Log incoming command with full input data on execution entry
    console.log(`🤖 Command /ลา called by @${interaction.user.username} - Input: Date=${dateInput}, Period=${period}, Type=${leaveType}, Reason="${reason}", Email=${email || "none"}`);
    // 2. Validate Date input
    const parseResult = (0, dateUtils_1.parseDateString)(dateInput);
    if (!parseResult.isValid || !parseResult.dateStr) {
        const errorEmbed = new discord_js_1.EmbedBuilder()
            .setColor("#ef4444") // Red
            .setTitle("❌ เกิดข้อผิดพลาดในการกรอกข้อมูล")
            .setDescription(parseResult.error || "รูปแบบวันที่ไม่ถูกต้อง")
            .setFooter({ text: "บอทลางานเกงการ์ 😈" });
        return interaction.editReply({ embeds: [errorEmbed] });
    }
    const isoDate = parseResult.dateStr;
    // 3. Enforce mandatory reason for ลากิจ and ลาอื่นๆ
    if ((leaveType === "ลากิจ" || leaveType === "ลาอื่นๆ") && !reason.trim()) {
        const errorEmbed = new discord_js_1.EmbedBuilder()
            .setColor("#ef4444")
            .setTitle("❌ จำเป็นต้องระบุเหตุผลการลา")
            .setDescription(`สำหรับการลาประเภท **"${leaveType}"** คุณจำเป็นต้องระบุเหตุผลประกอบการลาที่ชัดเจนในช่อง reason ด้วยครับ 😈`)
            .setFooter({ text: "บอทลางานเกงการ์ 😈" });
        return interaction.editReply({ embeds: [errorEmbed] });
    }
    // 4. Fetch User Details
    const member = interaction.member;
    const displayName = member && "displayName" in member
        ? member.displayName
        : interaction.user.displayName;
    const username = interaction.user.username;
    const userId = interaction.user.id;
    // 5. Check for duplicate leave
    const duplicateLeave = await dbService_1.dbService.checkDuplicateLeave(userId, isoDate, isoDate, leaveType);
    if (duplicateLeave) {
        const friendlyDuplicateDate = (0, dateUtils_1.formatToThaiFriendly)(duplicateLeave.startDate);
        const duplicateEmbed = new discord_js_1.EmbedBuilder()
            .setColor("#f97316") // Orange warning
            .setTitle("⚠️ การลาซ้ำ!")
            .setDescription(`คุณมีการลา**${leaveType}**ในวัน**${friendlyDuplicateDate}**แล้ว\n\n❌ ไม่สามารถลาซ้ำวันเดิมและประเภทเดียวกันได้`)
            .addFields({ name: "📅 วันที่มีการลาสอบแล้ว", value: friendlyDuplicateDate }, { name: "🏷️ ประเภท", value: duplicateLeave.leaveType }, { name: "⏱️ ช่วงเวลา", value: duplicateLeave.period })
            .setFooter({ text: "บอทลางานเกงการ์ 😈" });
        return interaction.editReply({ embeds: [duplicateEmbed] });
    }
    try {
        // 6. Save Leave entry to database
        const addedLeave = await dbService_1.dbService.addLeave({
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
        // 5. Create Success Embed response (Gengar Dark Purple Theme)
        const friendlyDate = (0, dateUtils_1.formatToThaiFriendly)(isoDate);
        // Color coordination based on leave type for enhanced visual cues
        let embedColor = "#8b5cf6"; // Purple default
        if (leaveType === "ลาป่วย")
            embedColor = "#ef4444"; // Red-pink
        else if (leaveType === "ลาพักร้อน")
            embedColor = "#2dd4bf"; // Teal
        else if (leaveType === "ลากิจ")
            embedColor = "#fbbf24"; // Amber
        const successEmbed = new discord_js_1.EmbedBuilder()
            .setColor(embedColor)
            .setTitle("👾 บันทึกวันลาสำเร็จ!")
            .setThumbnail(interaction.user.displayAvatarURL() || null)
            .addFields({
            name: "👤 ผู้ลา",
            value: `**${displayName}** (@${username})`,
            inline: true,
        }, { name: "🏷️ ประเภท", value: leaveType, inline: false }, { name: "📅 วันที่ลา", value: friendlyDate, inline: true }, { name: "⏱️ ช่วงเวลา", value: period, inline: true }, { name: "💬 เหตุผลเพิ่มเติม", value: reason || "-", inline: false })
            .setDescription("⚠️ **อย่าลืมลาในระบบ HR ด้วยนะ!**")
            .setFooter({ text: "😈 แปลงเข้าระบบปฏิทินของทีมโดยอัตโนมัติ" })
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
        console.error("Error saving leave from /ลา:", err);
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
