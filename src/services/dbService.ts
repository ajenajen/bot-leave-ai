import * as fs from "fs/promises";
import * as path from "path";

export interface Leave {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  commandType: "/ลา" | "/ลายาว";
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  period: string; // "เต็มวัน" | "ครึ่งวันเช้า" | "ครึ่งวันหลัง"
  leaveType: string; // "ลาป่วย" | "ลาพักร้อน" | "ลากิจ" | "ลาชดเชย"
  reason: string;
  email?: string; // Optional corporate email for personal calendar sync
  createdAt: string; // ISO string
}

export class DbService {
  private dbPath: string;
  private writeLock: Promise<void> = Promise.resolve();

  constructor(customDbPath?: string) {
    this.dbPath =
      customDbPath ||
      process.env.DB_PATH ||
      path.join(process.cwd(), "database/leaves.json");
  }

  /**
   * Initializes the database directory and file if they do not exist.
   */
  public async init(): Promise<void> {
    const dir = path.dirname(this.dbPath);
    try {
      await fs.mkdir(dir, { recursive: true });
    } catch (err) {
      // Ignore if directory already exists
    }

    try {
      await fs.access(this.dbPath);
    } catch {
      // File doesn't exist, create it with empty array
      await fs.writeFile(this.dbPath, "[]", "utf-8");
    }
  }

  /**
   * Reads all leaves from the database.
   */
  public async getAllLeaves(): Promise<Leave[]> {
    await this.init();
    try {
      const data = await fs.readFile(this.dbPath, "utf-8");
      return JSON.parse(data || "[]") as Leave[];
    } catch (err) {
      console.error("Error reading database file, returning empty list:", err);
      return [];
    }
  }

  /**
   * Adds a new leave entry. This operation is locked sequentially to ensure thread-safety.
   */
  public async addLeave(
    leaveData: Omit<Leave, "id" | "createdAt">,
  ): Promise<Leave> {
    // Acquire lock
    let releaseLock!: () => void;
    const nextLock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    const currentLock = this.writeLock;
    this.writeLock = nextLock;

    try {
      await currentLock; // Wait for previous operations to finish

      const leaves = await this.getAllLeaves();
      const newLeave: Leave = {
        ...leaveData,
        id: `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        createdAt: new Date().toISOString(),
      };

      leaves.push(newLeave);
      // Sort leaves by start date descending so newest are easy to retrieve
      leaves.sort((a, b) => b.startDate.localeCompare(a.startDate));

      await fs.writeFile(this.dbPath, JSON.stringify(leaves, null, 2), "utf-8");
      return newLeave;
    } finally {
      releaseLock(); // Release lock for the next operation
    }
  }

  /**
   * Checks for duplicate leave requests by userId, leaveType, and date range.
   * Returns the conflicting leave if found, null otherwise.
   */
  public async checkDuplicateLeave(
    userId: string,
    startDate: string,
    endDate: string,
    leaveType: string,
  ): Promise<Leave | null> {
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
  public async deleteLeave(id: string): Promise<boolean> {
    let releaseLock!: () => void;
    const nextLock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    const currentLock = this.writeLock;
    this.writeLock = nextLock;

    try {
      await currentLock;

      const leaves = await this.getAllLeaves();
      const index = leaves.findIndex((l) => l.id === id);
      if (index === -1) return false;

      leaves.splice(index, 1);
      await fs.writeFile(this.dbPath, JSON.stringify(leaves, null, 2), "utf-8");
      return true;
    } finally {
      releaseLock();
    }
  }
}

// Export single instances for standard use
export const dbService = new DbService();
export default dbService;
