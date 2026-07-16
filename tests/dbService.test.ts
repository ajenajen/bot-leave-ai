import { DbService, Leave } from "../src/services/dbService";
import * as fs from "fs/promises";
import * as path from "path";

describe("DbService - Local JSON Database Operations", () => {
  const tempDbPath = path.join(__dirname, "temp-leaves-test.json");
  let testDb: DbService;

  beforeEach(async () => {
    testDb = new DbService(tempDbPath);
    await testDb.init();
  });

  afterEach(async () => {
    try {
      await fs.unlink(tempDbPath);
    } catch {
      // Ignore if already deleted
    }
  });

  it("should initialize database with an empty array", async () => {
    const leaves = await testDb.getAllLeaves();
    expect(leaves).toEqual([]);
  });

  it("should add a leave and return complete leave data", async () => {
    const leaveData: Omit<Leave, "id" | "createdAt"> = {
      userId: "123",
      username: "somchai",
      displayName: "สมชาย ลาป่วย",
      commandType: "/ลา",
      startDate: "2026-07-15",
      endDate: "2026-07-15",
      period: "เต็มวัน",
      leaveType: "ลาป่วย",
      reason: "ปวดหัว ตัวร้อน",
    };

    const added = await testDb.addLeave(leaveData);
    expect(added.id).toBeDefined();
    expect(added.createdAt).toBeDefined();
    expect(added.username).toBe("somchai");
    expect(added.startDate).toBe("2026-07-15");

    const leaves = await testDb.getAllLeaves();
    expect(leaves).toHaveLength(1);
    expect(leaves[0].id).toBe(added.id);
  });

  it("should maintain sorting order of leaves by start date descending", async () => {
    await testDb.addLeave({
      userId: "1",
      username: "user1",
      displayName: "ยูเซอร์ 1",
      commandType: "/ลา",
      startDate: "2026-07-15",
      endDate: "2026-07-15",
      period: "เต็มวัน",
      leaveType: "ลากิจ",
      reason: "",
    });

    await testDb.addLeave({
      userId: "2",
      username: "user2",
      displayName: "ยูเซอร์ 2",
      commandType: "/ลายาว",
      startDate: "2026-07-18",
      endDate: "2026-07-20",
      period: "เต็มวัน",
      leaveType: "ลาพักร้อน",
      reason: "",
    });

    await testDb.addLeave({
      userId: "3",
      username: "user3",
      displayName: "ยูเซอร์ 3",
      commandType: "/ลา",
      startDate: "2026-07-16",
      endDate: "2026-07-16",
      period: "เต็มวัน",
      leaveType: "ลาป่วย",
      reason: "",
    });

    const leaves = await testDb.getAllLeaves();
    expect(leaves).toHaveLength(3);
    // Should be sorted by startDate descending: 2026-07-18, then 2026-07-16, then 2026-07-15
    expect(leaves[0].startDate).toBe("2026-07-18");
    expect(leaves[1].startDate).toBe("2026-07-16");
    expect(leaves[2].startDate).toBe("2026-07-15");
  });

  it("should handle deletion of a leave correctly", async () => {
    const leave = await testDb.addLeave({
      userId: "123",
      username: "somchai",
      displayName: "สมชาย",
      commandType: "/ลา",
      startDate: "2026-07-15",
      endDate: "2026-07-15",
      period: "เต็มวัน",
      leaveType: "ลาป่วย",
      reason: "",
    });

    const deletedSuccess = await testDb.deleteLeave(leave.id);
    expect(deletedSuccess).toBe(true);

    const leaves = await testDb.getAllLeaves();
    expect(leaves).toHaveLength(0);

    const deleteNonExistent = await testDb.deleteLeave("non-existent-id");
    expect(deleteNonExistent).toBe(false);
  });

  it("should handle highly concurrent writes safely using sequential locking", async () => {
    const writes = Array.from({ length: 15 }).map((_, index) =>
      testDb.addLeave({
        userId: `${index}`,
        username: `user_${index}`,
        displayName: `Display ${index}`,
        commandType: "/ลา",
        startDate: "2026-07-15",
        endDate: "2026-07-15",
        period: "เต็มวัน",
        leaveType: "ลากิจ",
        reason: `${index}`,
      })
    );

    const results = await Promise.all(writes);
    expect(results).toHaveLength(15);

    const finalLeaves = await testDb.getAllLeaves();
    expect(finalLeaves).toHaveLength(15);

    // Verify all records were actually saved and are readable
    const usernames = finalLeaves.map((l) => l.username).sort();
    expect(usernames).toHaveLength(15);
  });
});
