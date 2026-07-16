"use strict";
/**
 * Date Utilities for Gengar Leave Bot
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidDateFormat = isValidDateFormat;
exports.parseDateString = parseDateString;
exports.isLeapYear = isLeapYear;
exports.isDateAfter = isDateAfter;
exports.isDateBefore = isDateBefore;
exports.isoToThaiDisplay = isoToThaiDisplay;
exports.getDurationDays = getDurationDays;
exports.formatToThaiFriendly = formatToThaiFriendly;
exports.getAutocompleteSuggestions = getAutocompleteSuggestions;
/**
 * Checks if string is in format DD/MM/YYYY
 */
function isValidDateFormat(dateStr) {
    const dateRegex = /^\d{1,2}\/\d{1,2}\/\d{4}$/;
    return dateRegex.test(dateStr);
}
/**
 * Parse a DD/MM/YYYY date string.
 * Automatically handles Thai Buddhist Era (B.E. > 2400) by converting to A.D. (subtracting 543).
 * Validates days, months, and leap years.
 * Returns parsed ISO date string (YYYY-MM-DD) if valid, or an error.
 */
function parseDateString(dateStr) {
    const trimmed = dateStr.trim();
    if (!isValidDateFormat(trimmed)) {
        return {
            isValid: false,
            error: "รูปแบบวันที่ไม่ถูกต้อง กรุณาใช้รูปแบบ DD/MM/YYYY (เช่น 15/07/2026)"
        };
    }
    const [dayStr, monthStr, yearStr] = trimmed.split("/");
    let day = parseInt(dayStr, 10);
    let month = parseInt(monthStr, 10);
    let year = parseInt(yearStr, 10);
    // Auto-convert Buddhist Era (B.E.) to Gregorian A.D.
    // e.g. 2569 B.E. -> 2026 A.D.
    if (year > 2400) {
        year = year - 543;
    }
    if (month < 1 || month > 12) {
        return {
            isValid: false,
            error: `เดือนไม่ถูกต้อง: ${monthStr} (ต้องอยู่ในช่วง 01 - 12)`
        };
    }
    // Check days in month
    const daysInMonth = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const maxDay = daysInMonth[month - 1];
    if (day < 1 || day > maxDay) {
        return {
            isValid: false,
            error: `วันที่ไม่ถูกต้อง: วันที่ ${dayStr} ไม่มีอยู่ในเดือน ${monthStr}/${year} (ต้องอยู่ระหว่าง 01 - ${maxDay})`
        };
    }
    // Format ISO strings
    const formattedDay = String(day).padStart(2, "0");
    const formattedMonth = String(month).padStart(2, "0");
    const formattedYear = String(year);
    return {
        isValid: true,
        dateStr: `${formattedYear}-${formattedMonth}-${formattedDay}`
    };
}
/**
 * Check if a year is a leap year
 */
function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}
/**
 * Check if date1 is after date2 (dates in YYYY-MM-DD format)
 */
function isDateAfter(dateStr1, dateStr2) {
    const d1 = new Date(dateStr1);
    const d2 = new Date(dateStr2);
    return d1.getTime() > d2.getTime();
}
/**
 * Check if date1 is before date2 (dates in YYYY-MM-DD format)
 */
function isDateBefore(dateStr1, dateStr2) {
    const d1 = new Date(dateStr1);
    const d2 = new Date(dateStr2);
    return d1.getTime() < d2.getTime();
}
/**
 * Convert YYYY-MM-DD ISO string to DD/MM/YYYY format for display
 */
function isoToThaiDisplay(isoStr) {
    if (!isoStr)
        return "";
    const parts = isoStr.split("-");
    if (parts.length !== 3)
        return isoStr;
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`;
}
/**
 * Calculate the number of days between start and end date (inclusive, YYYY-MM-DD)
 */
function getDurationDays(startDateStr, endDateStr) {
    const d1 = new Date(startDateStr);
    const d2 = new Date(endDateStr);
    const diffTime = d2.getTime() - d1.getTime();
    if (diffTime < 0)
        return 0;
    // Convert milliseconds to days and add 1 (inclusive)
    return Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
}
/**
 * Formats YYYY-MM-DD into a readable Thai text (e.g. 15 ก.ค. 2026)
 */
function formatToThaiFriendly(isoStr) {
    if (!isoStr)
        return "";
    const date = new Date(isoStr);
    if (isNaN(date.getTime()))
        return isoStr;
    const monthsThaiShort = [
        "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
        "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."
    ];
    const day = date.getDate();
    const month = monthsThaiShort[date.getMonth()];
    const year = date.getFullYear() + 543; // Display in B.E. year for extra local feel, or keep A.D. Let's show A.D. but label B.E. Let's do B.E. (พ.ศ.) for friendly Thai text!
    return `${day} ${month} ${year}`;
}
/**
 * Generates autocomplete date suggestions starting from today for the next 7 days.
 * Formats suggestions with friendly labels (e.g., Today, Tomorrow, and Thai days).
 * Outputs value as DD/MM/YYYY.
 */
function getAutocompleteSuggestions(referenceDate = new Date()) {
    const suggestions = [];
    const weekdaysThai = ["วันอาทิตย์", "วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์"];
    for (let i = 0; i < 8; i++) {
        const d = new Date(referenceDate);
        d.setDate(referenceDate.getDate() + i);
        const day = String(d.getDate()).padStart(2, "0");
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const year = d.getFullYear();
        const value = `${day}/${month}/${year}`;
        let labelSuffix = "";
        if (i === 0) {
            labelSuffix = " (วันนี้)";
        }
        else if (i === 1) {
            labelSuffix = " (พรุ่งนี้)";
        }
        else if (i === 2) {
            labelSuffix = " (มะรืนนี้)";
        }
        else {
            labelSuffix = ` (${weekdaysThai[d.getDay()]})`;
        }
        suggestions.push({
            name: `${value}${labelSuffix}`,
            value: value
        });
    }
    return suggestions;
}
