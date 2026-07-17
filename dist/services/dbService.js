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
Object.defineProperty(exports, "__esModule", { value: true });
exports.dbService = exports.DbService = void 0;
const fs = __importStar(require("fs/promises"));
const path = __importStar(require("path"));
class DbService {
    dbPath;
    writeLock = Promise.resolve();
    constructor(customDbPath) {
        this.dbPath =
            customDbPath || path.join(process.cwd(), "database/leaves.json");
    }
    /**
     * Initializes the database directory and file if they do not exist.
     */
    async init() {
        const dir = path.dirname(this.dbPath);
        try {
            await fs.mkdir(dir, { recursive: true });
        }
        catch (err) {
            // Ignore if directory already exists
        }
        try {
            await fs.access(this.dbPath);
        }
        catch {
            // File doesn't exist, create it with empty array
            await fs.writeFile(this.dbPath, "[]", "utf-8");
        }
    }
    /**
     * Reads all leaves from the database.
     */
    async getAllLeaves() {
        await this.init();
        try {
            const data = await fs.readFile(this.dbPath, "utf-8");
            return JSON.parse(data || "[]");
        }
        catch (err) {
            console.error("Error reading database file, returning empty list:", err);
            return [];
        }
    }
    /**
     * Adds a new leave entry. This operation is locked sequentially to ensure thread-safety.
     */
    async addLeave(leaveData) {
        // Acquire lock
        let releaseLock;
        const nextLock = new Promise((resolve) => {
            releaseLock = resolve;
        });
        const currentLock = this.writeLock;
        this.writeLock = nextLock;
        try {
            await currentLock; // Wait for previous operations to finish
            const leaves = await this.getAllLeaves();
            const newLeave = {
                ...leaveData,
                id: `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                createdAt: new Date().toISOString(),
            };
            leaves.push(newLeave);
            // Sort leaves by start date descending so newest are easy to retrieve
            leaves.sort((a, b) => b.startDate.localeCompare(a.startDate));
            await fs.writeFile(this.dbPath, JSON.stringify(leaves, null, 2), "utf-8");
            return newLeave;
        }
        finally {
            releaseLock(); // Release lock for the next operation
        }
    }
    /**
     * Checks for duplicate leave requests by userId, leaveType, and date range.
     * Returns the conflicting leave if found, null otherwise.
     */
    async checkDuplicateLeave(userId, startDate, endDate, leaveType) {
        const leaves = await this.getAllLeaves();
        // Find a leave that matches: same userId, same leaveType, and overlapping dates
        const duplicate = leaves.find((leave) => {
            if (leave.userId !== userId || leave.leaveType !== leaveType) {
                return false;
            }
            // Check for date overlap
            // Two date ranges overlap if: start1 <= end2 AND start2 <= end1
            const leaveStart = leave.startDate;
            const leaveEnd = leave.endDate;
            return startDate <= leaveEnd && leaveStart <= endDate;
        });
        return duplicate || null;
    }
    /**
     * Deletes a leave entry by ID (useful for cancellation or management). Thread-safe.
     */
    async deleteLeave(id) {
        let releaseLock;
        const nextLock = new Promise((resolve) => {
            releaseLock = resolve;
        });
        const currentLock = this.writeLock;
        this.writeLock = nextLock;
        try {
            await currentLock;
            const leaves = await this.getAllLeaves();
            const index = leaves.findIndex((l) => l.id === id);
            if (index === -1)
                return false;
            leaves.splice(index, 1);
            await fs.writeFile(this.dbPath, JSON.stringify(leaves, null, 2), "utf-8");
            return true;
        }
        finally {
            releaseLock();
        }
    }
}
exports.DbService = DbService;
// Export single instances for standard use
exports.dbService = new DbService();
exports.default = exports.dbService;
