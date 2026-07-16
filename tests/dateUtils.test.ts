import {
  isValidDateFormat,
  parseDateString,
  isLeapYear,
  isDateAfter,
  isDateBefore,
  getDurationDays,
  isoToThaiDisplay,
  formatToThaiFriendly,
  getAutocompleteSuggestions,
} from "../src/utils/dateUtils";

describe("dateUtils - Date Verification", () => {
  describe("isValidDateFormat", () => {
    it("should accept valid DD/MM/YYYY formats", () => {
      expect(isValidDateFormat("15/07/2026")).toBe(true);
      expect(isValidDateFormat("1/1/2026")).toBe(true);
      expect(isValidDateFormat("05/09/2026")).toBe(true);
    });

    it("should reject invalid formats", () => {
      expect(isValidDateFormat("15-07-2026")).toBe(false);
      expect(isValidDateFormat("2026/07/15")).toBe(false);
      expect(isValidDateFormat("15/07/26")).toBe(false);
      expect(isValidDateFormat("abcdef")).toBe(false);
    });
  });

  describe("parseDateString", () => {
    it("should successfully parse standard valid Christian Era dates", () => {
      const result = parseDateString("15/07/2026");
      expect(result.isValid).toBe(true);
      expect(result.dateStr).toBe("2026-07-15");
      expect(result.error).toBeUndefined();
    });

    it("should automatically convert Buddhist Era (B.E.) to Christian Era (A.D.)", () => {
      // 2569 B.E. should convert to 2026 A.D. (2569 - 543 = 2026)
      const result = parseDateString("15/07/2569");
      expect(result.isValid).toBe(true);
      expect(result.dateStr).toBe("2026-07-15");
    });

    it("should reject invalid months", () => {
      const result = parseDateString("15/13/2026");
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("เดือนไม่ถูกต้อง");
    });

    it("should reject invalid days according to month constraints", () => {
      const result = parseDateString("31/04/2026"); // April has only 30 days
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("วันที่ไม่ถูกต้อง");
    });

    it("should handle leap year correctly for February", () => {
      // 2024 is a leap year (Feb has 29 days)
      const leapResult = parseDateString("29/02/2024");
      expect(leapResult.isValid).toBe(true);
      expect(leapResult.dateStr).toBe("2024-02-29");

      // 2025 is not a leap year
      const nonLeapResult = parseDateString("29/02/2025");
      expect(nonLeapResult.isValid).toBe(false);
      expect(nonLeapResult.error).toContain("วันที่ไม่ถูกต้อง");
    });
  });

  describe("isLeapYear", () => {
    it("should identify leap years correctly", () => {
      expect(isLeapYear(2024)).toBe(true);
      expect(isLeapYear(2000)).toBe(true);
      expect(isLeapYear(2100)).toBe(false); // divisible by 100 but not 400
      expect(isLeapYear(2025)).toBe(false);
    });
  });

  describe("isDateAfter / isDateBefore", () => {
    it("should compare ISO dates correctly", () => {
      expect(isDateAfter("2026-07-16", "2026-07-15")).toBe(true);
      expect(isDateAfter("2026-07-15", "2026-07-16")).toBe(false);

      expect(isDateBefore("2026-07-15", "2026-07-16")).toBe(true);
      expect(isDateBefore("2026-07-16", "2026-07-15")).toBe(false);
    });
  });

  describe("isoToThaiDisplay", () => {
    it("should format ISO string to DD/MM/YYYY", () => {
      expect(isoToThaiDisplay("2026-07-15")).toBe("15/07/2026");
    });
  });

  describe("getDurationDays", () => {
    it("should compute range length inclusively", () => {
      expect(getDurationDays("2026-07-15", "2026-07-15")).toBe(1);
      expect(getDurationDays("2026-07-15", "2026-07-17")).toBe(3);
    });

    it("should return 0 for inverted ranges", () => {
      expect(getDurationDays("2026-07-17", "2026-07-15")).toBe(0);
    });
  });

  describe("formatToThaiFriendly", () => {
    it("should output nice Thai B.E. strings", () => {
      expect(formatToThaiFriendly("2026-07-15")).toBe("15 ก.ค. 2569");
    });
  });

  describe("getAutocompleteSuggestions", () => {
    it("should generate 8 suggestions", () => {
      const suggestions = getAutocompleteSuggestions(new Date(2026, 6, 15)); // 15 July 2026
      expect(suggestions).toHaveLength(8);
      expect(suggestions[0]).toEqual({ name: "15/07/2026 (วันนี้)", value: "15/07/2026" });
      expect(suggestions[1]).toEqual({ name: "16/07/2026 (พรุ่งนี้)", value: "16/07/2026" });
      expect(suggestions[2]).toEqual({ name: "17/07/2026 (มะรืนนี้)", value: "17/07/2026" });
    });
  });
});
