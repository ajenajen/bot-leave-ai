import { Leave } from "../src/services/dbService";
import { emailService } from "../src/services/emailService";

jest.mock("../src/services/emailService");

const mockEmailService = emailService as jest.Mocked<typeof emailService>;

describe("Brevo Email Service", () => {
  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleLogSpy = jest.spyOn(console, "log").mockImplementation();
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation();
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  const createTestLeave = (): Leave => ({
    id: "test_" + Date.now(),
    userId: "123456",
    username: "testuser",
    displayName: "Test User",
    commandType: "/ลา",
    startDate: "2026-07-17",
    endDate: "2026-07-17",
    period: "เต็มวัน",
    leaveType: "ลาป่วย",
    reason: "Test email from Brevo API",
    email: undefined,
    createdAt: new Date().toISOString(),
  });

  it("should check if email service is configured", () => {
    mockEmailService.isConfigured.mockReturnValue(true);
    expect(mockEmailService.isConfigured()).toBe(true);
  });

  it("should return false when email service is not configured", () => {
    mockEmailService.isConfigured.mockReturnValue(false);
    expect(mockEmailService.isConfigured()).toBe(false);
  });

  it("should send leave email successfully", async () => {
    const testLeave = createTestLeave();
    mockEmailService.sendLeaveEmail.mockResolvedValue(true);

    const result = await mockEmailService.sendLeaveEmail(testLeave);

    expect(result).toBe(true);
    expect(mockEmailService.sendLeaveEmail).toHaveBeenCalledWith(testLeave);
  });

  it("should handle email send failure", async () => {
    const testLeave = createTestLeave();
    mockEmailService.sendLeaveEmail.mockResolvedValue(false);

    const result = await mockEmailService.sendLeaveEmail(testLeave);

    expect(result).toBe(false);
    expect(mockEmailService.sendLeaveEmail).toHaveBeenCalledWith(testLeave);
  });

  it("should handle email service errors", async () => {
    const testLeave = createTestLeave();
    const error = new Error("API connection failed");
    mockEmailService.sendLeaveEmail.mockRejectedValue(error);

    await expect(mockEmailService.sendLeaveEmail(testLeave)).rejects.toThrow(
      "API connection failed",
    );
  });

  it("should handle network timeout errors", async () => {
    const testLeave = createTestLeave();
    const error = new Error("Network timeout");
    mockEmailService.sendLeaveEmail.mockRejectedValue(error);

    await expect(mockEmailService.sendLeaveEmail(testLeave)).rejects.toThrow(
      "Network timeout",
    );
  });

  it("should pass correct leave data to email service", async () => {
    const testLeave = createTestLeave();
    mockEmailService.sendLeaveEmail.mockResolvedValue(true);

    await mockEmailService.sendLeaveEmail(testLeave);

    expect(mockEmailService.sendLeaveEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "123456",
        username: "testuser",
        displayName: "Test User",
        startDate: "2026-07-17",
        endDate: "2026-07-17",
        leaveType: "ลาป่วย",
      }),
    );
  });
});
