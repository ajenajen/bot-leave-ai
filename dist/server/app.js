"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const path = __importStar(require("path"));
const XLSX = __importStar(require("xlsx"));
const dbService_1 = require("../services/dbService");
const dateUtils_1 = require("../utils/dateUtils");
const app = (0, express_1.default)();
app.use(express_1.default.json());
// Enable CORS for all routes (essential for GCS Static Bucket / Netlify to fetch from GCP Cloud Run)
app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    // Handle preflight OPTIONS requests
    if (req.method === "OPTIONS") {
        return res.sendStatus(200);
    }
    next();
});
// Serve static files for the usage guideline and live dashboard
app.use(express_1.default.static(path.join(__dirname, "public")));
/**
 * API: Get all leave entries from the database
 */
app.get("/api/leaves", async (req, res) => {
    try {
        const leaves = await dbService_1.dbService.getAllLeaves();
        console.log(`🌐 GET /api/leaves - Returned ${leaves.length} records`);
        res.json(leaves);
    }
    catch (err) {
        console.error("API error fetching leaves:", err);
        res.status(500).json({ error: "ไม่สามารถดึงข้อมูลวันลาได้" });
    }
});
/**
 * API: Export leave entries to an Excel sheet.
 * Creates an 'Overview' tab compiling all leaves, and a separate tab (worksheet) for each individual person.
 */
app.get("/api/leaves/export", async (req, res) => {
    try {
        const leaves = await dbService_1.dbService.getAllLeaves();
        console.log(`🌐 GET /api/leaves/export - Generated Excel report`);
        // Create a new empty Workbook
        const wb = XLSX.utils.book_new();
        // 1. Create Overview sheet data
        const overviewData = leaves.map((l) => ({
            ID: l.id,
            "ชื่อผู้ใช้ Discord": l.username,
            ชื่อผู้ลา: l.displayName,
            ประเภทคำสั่ง: l.commandType,
            "วันที่เริ่มต้น": (0, dateUtils_1.isoToThaiDisplay)(l.startDate),
            "วันที่สิ้นสุด": (0, dateUtils_1.isoToThaiDisplay)(l.endDate),
            ระยะเวลา: l.commandType === "/ลา" ? l.period : `${(0, dateUtils_1.getDurationDays)(l.startDate, l.endDate)} วัน`,
            "ประเภทการลา": l.leaveType,
            "เหตุผลเพิ่มเติม": l.reason || "-",
            "เวลาที่ทำรายการ": (0, dateUtils_1.formatToThaiFriendly)(l.createdAt.substring(0, 10)) + " " + new Date(l.createdAt).toLocaleTimeString("th-TH"),
        }));
        const wsOverview = XLSX.utils.json_to_sheet(overviewData);
        XLSX.utils.book_append_sheet(wb, wsOverview, "ภาพรวมทั้งหมด");
        // 2. Group leaves by employee name
        const leavesByEmployee = {};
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
                "วันที่เริ่มต้น": (0, dateUtils_1.isoToThaiDisplay)(l.startDate),
                "วันที่สิ้นสุด": (0, dateUtils_1.isoToThaiDisplay)(l.endDate),
                ระยะเวลา: l.commandType === "/ลา" ? l.period : `${(0, dateUtils_1.getDurationDays)(l.startDate, l.endDate)} วัน`,
                "ประเภทการลา": l.leaveType,
                "เหตุผลเพิ่มเติม": l.reason || "-",
                "เวลาที่ทำรายการ": (0, dateUtils_1.formatToThaiFriendly)(l.createdAt.substring(0, 10)),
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
        const excelBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
        // Send file response
        const filename = `leaves_export_${Date.now()}.xlsx`;
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.send(excelBuffer);
    }
    catch (err) {
        console.error("Excel generation error:", err);
        res.status(500).json({ error: "เกิดข้อผิดพลาดในการสร้างไฟล์ Excel" });
    }
});
exports.default = app;
