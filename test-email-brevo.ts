import { emailService } from "./src/services/emailService";

jest.mock("dotenv");
jest.mock("./src/services/emailService");

const mockEmailService = emailService as jest.Mocked<typeof emailService>;

describe("testBrevoEmail", () => {
  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;
  let processExitSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleLogSpy = jest.spyOn(console, "log").mockImplementation();
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation();
    processExitSpy = jest.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("process.exit called");
    });
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
    processExitSpy.mockRestore();
  });

  it("should log configuration status when email service is configured", async () => {
    mockEmailService.isConfigured.mockReturnValue(true);
    mockEmailService.sendLeaveEmail.mockResolvedValue(true);

    // Dynamically import and run the test function
    const { testBrevoEmail } = await import("./test-email-brevo");
    await expect(testBrevoEmail()).resolves.toBeUndefined();

    expect(consoleLogSpy).toHaveBeenCalledWith(
      expect.stringContaining("🚀 Testing Brevo email service"),
    );
    expect(consoleLogSpy).toHaveBeenCalledWith(
      expect.stringContaining("📧 Is configured"),
      expect.stringContaining("✅ Yes"),
    );
  });

  it("should exit when email service is not configured", async () => {
    mockEmailService.isConfigured.mockReturnValue(false);

    const { testBrevoEmail } = await import("./test-email-brevo");
    await expect(testBrevoEmail()).rejects.toThrow("process.exit called");

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining("❌ Email service not configured"),
    );
    expect(processExitSpy).toHaveBeenCalledWith(1);
  });

  it("should send leave email successfully", async () => {
    mockEmailService.isConfigured.mockReturnValue(true);
    mockEmailService.sendLeaveEmail.mockResolvedValue(true);

    const { testBrevoEmail } = await import("./test-email-brevo");
    await expect(testBrevoEmail()).resolves.toBeUndefined();

    expect(mockEmailService.sendLeaveEmail).toHaveBeenCalled();
    expect(consoleLogSpy).toHaveBeenCalledWith(
      expect.stringContaining("✅ Email sent successfully"),
    );
  });

  it("should handle email send failure", async () => {
    mockEmailService.isConfigured.mockReturnValue(true);
    mockEmailService.sendLeaveEmail.mockResolvedValue(false);

    const { testBrevoEmail } = await import("./test-email-brevo");
    await expect(testBrevoEmail()).rejects.toThrow("process.exit called");

    expect(consoleLogSpy).toHaveBeenCalledWith(
      expect.stringContaining("❌ Email send failed"),
    );
    expect(processExitSpy).toHaveBeenCalledWith(1);
  });

  it("should handle email service errors", async () => {
    mockEmailService.isConfigured.mockReturnValue(true);
    mockEmailService.sendLeaveEmail.mockRejectedValue(
      new Error("API connection failed"),
    );

    const { testBrevoEmail } = await import("./test-email-brevo");
    await expect(testBrevoEmail()).rejects.toThrow("API connection failed");

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining("❌ Test failed"),
      expect.any(Error),
    );
    expect(processExitSpy).toHaveBeenCalledWith(1);
  });
});

//npx tsx test-email-brevo.ts
