import express from "express";
import * as path from "path";
import * as XLSX from "xlsx";
import { dbService } from "../services/dbService";
import {
  formatToThaiFriendly,
  getDurationDays,
  isoToThaiDisplay,
} from "../utils/dateUtils";

const app = express();

app.use(express.json());

// Enable CORS for all routes (essential for GCS Static Bucket / Netlify to fetch from GCP Cloud Run)
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, OPTIONS",
  );
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  // Handle preflight OPTIONS requests
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Serve static files for the usage guideline and live dashboard
app.use(express.static(path.join(__dirname, "public")));

/**
 * API: Get all leave entries from the database
 */
app.get("/api/leaves", async (req, res) => {
  try {
    const leaves = await dbService.getAllLeaves();
    console.log(`🌐 GET /api/leaves - Returned ${leaves.length} records`);
    res.json(leaves);
  } catch (err) {
    console.error("API error fetching leaves:", err);
    res.status(500).json({ error: "ไม่สามารถดึงข้อมูลวันลาได้" });
  }
});

/**
 * API: Delete a leave entry by ID with password protection
 */
app.delete("/api/leaves/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;

    // Password validation (hardcoded for now)
    if (password !== "123456") {
      console.warn(`🚫 DELETE /api/leaves/${id} - Invalid password attempt`);
      return res.status(401).json({ error: "Invalid password" });
    }

    const deleted = await dbService.deleteLeave(id);
    if (!deleted) {
      console.warn(`🚫 DELETE /api/leaves/${id} - Leave record not found`);
      return res.status(404).json({ error: "Leave record not found" });
    }

    console.log(`✅ DELETE /api/leaves/${id} - Leave deleted successfully`);
    res.json({ success: true, message: "Leave deleted successfully" });
  } catch (err) {
    console.error("API error deleting leave:", err);
    res.status(500).json({ error: "ไม่สามารถลบวันลาได้" });
  }
});

/**
 * API: Export leave entries to an Excel sheet.
 * Creates an 'Overview' tab compiling all leaves, and a separate tab (worksheet) for each individual person.
 */
app.get("/api/leaves/export", async (req, res) => {
  try {
    const leaves = await dbService.getAllLeaves();
    console.log(`🌐 GET /api/leaves/export - Generated Excel report`);

    // Create a new empty Workbook
    const wb = XLSX.utils.book_new();

    // 1. Create Overview sheet data
    const overviewData = leaves.map((l) => ({
      ID: l.id,
      "ชื่อผู้ใช้ Discord": l.username,
      ชื่อผู้ลา: l.displayName,
      ประเภทคำสั่ง: l.commandType,
      วันที่เริ่มต้น: isoToThaiDisplay(l.startDate),
      วันที่สิ้นสุด: isoToThaiDisplay(l.endDate),
      ระยะเวลา:
        l.commandType === "/ลา"
          ? l.period
          : `${getDurationDays(l.startDate, l.endDate)} วัน`,
      ประเภทการลา: l.leaveType,
      เหตุผลเพิ่มเติม: l.reason || "-",
      เวลาที่ทำรายการ:
        formatToThaiFriendly(l.createdAt.substring(0, 10)) +
        " " +
        new Date(l.createdAt).toLocaleTimeString("th-TH"),
    }));

    const wsOverview = XLSX.utils.json_to_sheet(overviewData);
    XLSX.utils.book_append_sheet(wb, wsOverview, "ภาพรวมทั้งหมด");

    // 2. Group leaves by employee name
    const leavesByEmployee: Record<string, typeof leaves> = {};
    for (const leave of leaves) {
      const name = leave.displayName || leave.username || "ผู้ใช้ไม่ระบุชื่อ";
      if (!leavesByEmployee[name]) {
        leavesByEmployee[name] = [];
      }
      leavesByEmployee[name].push(leave);
    }

    // 3. Create a separate worksheet tab for each employee
    for (const [employeeName, empLeaves] of Object.entries(leavesByEmployee)) {
      const empData = empLeaves.map((l) => ({
        ประเภทคำสั่ง: l.commandType,
        วันที่เริ่มต้น: isoToThaiDisplay(l.startDate),
        วันที่สิ้นสุด: isoToThaiDisplay(l.endDate),
        ระยะเวลา:
          l.commandType === "/ลา"
            ? l.period
            : `${getDurationDays(l.startDate, l.endDate)} วัน`,
        ประเภทการลา: l.leaveType,
        เหตุผลเพิ่มเติม: l.reason || "-",
        เวลาที่ทำรายการ: formatToThaiFriendly(l.createdAt.substring(0, 10)),
      }));

      const wsEmp = XLSX.utils.json_to_sheet(empData);

      // Excel sheet tab requirements: max 31 characters, cannot contain: \ / ? * [ ]
      let sanitizedTabName = employeeName
        .replace(/[\\/?*\[\]]/g, "")
        .substring(0, 31)
        .trim();

      if (!sanitizedTabName) {
        sanitizedTabName = "ผู้ใช้";
      }

      XLSX.utils.book_append_sheet(wb, wsEmp, sanitizedTabName);
    }

    // Write Excel workbook to binary buffer
    const excelBuffer = XLSX.write(wb, {
      type: "buffer",
      bookType: "xlsx",
    }) as Buffer;

    // Send file response
    const filename = `leaves_export_${Date.now()}.xlsx`;
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.send(excelBuffer);
  } catch (err) {
    console.error("Excel generation error:", err);
    res.status(500).json({ error: "เกิดข้อผิดพลาดในการสร้างไฟล์ Excel" });
  }
});

export default app;
