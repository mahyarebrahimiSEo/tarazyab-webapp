import os from "os";
import * as XLSX from "xlsx";
import { cacheStore } from "../../config/redis-adapter";
import { AppError } from "../../utils/api-response.util";
import { generateSecurePassword, hashPassword } from "../../utils/password-hasher.util";
import { getLiveLogs, getQueueStats, pushLiveLog } from "../../queues/event.workers";
import { issueAuthTokens } from "../auth/auth.service";
import { superAdminProperty } from "./super-admin.property";

const ROLE_LABELS_FA: Record<string, string> = {
  INSTITUTE_DIRECTOR: "رئیس موسسه",
  CONSULTANT: "مشاور",
  STUDENT: "دانش‌آموز",
  SUPER_ADMIN: "سوپر ادمین",
};

function sortPersianAlpha<T extends { fullName: string }>(arr: T[]): T[] {
  return [...arr].sort((a, b) => a.fullName.localeCompare(b.fullName, "fa"));
}

function makeUsernameFromPhone(role: string, phone: string): string {
  const prefix =
    role === "INSTITUTE_DIRECTOR" ? "dir" : role === "CONSULTANT" ? "con" : "stu";
  return `${prefix}_${phone.slice(-6)}`;
}

export const superAdminService = {
  async getOverview() {
    const [institutes, errors, tickets, leads, counts] = await Promise.all([
      superAdminProperty.getAllInstitutesWithHierarchy(),
      superAdminProperty.getTelemetryErrors(),
      superAdminProperty.getSupportTickets(),
      superAdminProperty.getInboundLeads(),
      superAdminProperty.getSystemCounts(),
    ]);

    const memUsage = process.memoryUsage();
    const health = {
      apiLatencyMs: Math.floor(18 + Math.random() * 14),
      uptimeSeconds: Math.floor(process.uptime()),
      memoryUsedMb: Math.round(memUsage.rss / 1024 / 1024),
      cpuLoadPercent: Math.min(95, Math.round((os.loadavg()[0] || 0.24) * 20 + 12)),
      redis: cacheStore.getStats(),
      queues: getQueueStats(),
      smsCreditRemaining: 14250,
    };

    const structuredInstitutes = institutes.map((inst) => {
      const directors = sortPersianAlpha(
        inst.users.filter((u) => u.role === "INSTITUTE_DIRECTOR")
      );
      const consultants = sortPersianAlpha(
        inst.users.filter((u) => u.role === "CONSULTANT")
      );
      const students = sortPersianAlpha(
        inst.users.filter((u) => u.role === "STUDENT")
      );

      return {
        id: inst.id,
        name: inst.name,
        code: inst.code,
        domain: inst.domain,
        plan: inst.plan,
        seatLimit: inst.seatLimit,
        usedSeats: students.length,
        expiresAt: inst.expiresAt,
        isActive: inst.isActive,
        counts: {
          directors: directors.length,
          consultants: consultants.length,
          students: students.length,
        },
        hierarchy: {
          directors: directors.map((d) => ({
            id: d.id,
            fullName: d.fullName,
            phone: d.phone,
            username: d.username,
            credentialPreview: d.credentialPreview || "••••••••",
            isAlsoConsultant: d.isAlsoConsultant,
            assignedStudents: d.consultantRoster.map((r) => r.student),
          })),
          consultants: consultants.map((c) => ({
            id: c.id,
            fullName: c.fullName,
            phone: c.phone,
            username: c.username,
            credentialPreview: c.credentialPreview || "••••••••",
            assignedStudents: c.consultantRoster.map((r) => r.student),
          })),
          students: students.map((s) => ({
            id: s.id,
            fullName: s.fullName,
            phone: s.phone,
            username: s.username,
            credentialPreview: s.credentialPreview || "••••••••",
            grade: s.grade,
            field: s.field,
            currentStreak: s.currentStreak,
            consultantName: s.studentRoster[0]?.consultant.fullName || "تخصیص نیافته",
          })),
        },
      };
    });

    return {
      health,
      counts,
      institutes: structuredInstitutes,
      errors,
      tickets,
      leads,
      liveLogs: getLiveLogs(50),
    };
  },

  async createInstitute(dto: {
    name: string;
    code: string;
    domain: string;
    plan: string;
    seatLimit: number;
    directorName: string;
    directorPhone: string;
    directorPassword?: string;
    isAlsoConsultant: boolean;
  }) {
    const rawPassword = dto.directorPassword || generateSecurePassword(10);
    const passwordHash = await hashPassword(rawPassword);
    const directorUsername = `dir_${dto.code.toLowerCase()}`;

    try {
      const res = await superAdminProperty.createInstituteWithDirector({
        ...dto,
        directorUsername,
        passwordHash,
        credentialPreview: rawPassword,
      });
      pushLiveLog("INFO", "SuperAdmin", `Created new institute: ${dto.name} (${dto.domain})`);
      return res;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "P2002") {
        throw new AppError("DUPLICATE_USER", "کد موسسه، دامنه یا شماره موبایل مدیر تکراری است.");
      }
      throw err;
    }
  },

  async createUser(dto: {
    instituteId: string;
    role: string;
    fullName: string;
    phone: string;
    username?: string;
    password?: string;
    grade?: string;
    field?: string;
    consultantId?: string;
    isAlsoConsultant?: boolean;
  }) {
    const rawPassword = dto.password || generateSecurePassword(10);
    const passwordHash = await hashPassword(rawPassword);
    const username = dto.username || makeUsernameFromPhone(dto.role, dto.phone);

    try {
      const user = await superAdminProperty.createUser({
        instituteId: dto.instituteId,
        role: dto.role,
        fullName: dto.fullName,
        phone: dto.phone,
        username,
        passwordHash,
        credentialPreview: rawPassword,
        grade: dto.grade,
        field: dto.field,
        consultantId: dto.consultantId,
        isAlsoConsultant: dto.isAlsoConsultant,
      });
      pushLiveLog("INFO", "SuperAdmin", `Provisioned ${dto.role}: ${dto.fullName}`);
      return {
        id: user.id,
        fullName: user.fullName,
        phone: user.phone,
        username: user.username,
        role: user.role,
        password: rawPassword,
      };
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "P2002") {
        throw new AppError("DUPLICATE_USER");
      }
      throw err;
    }
  },

  async resetUserPassword(userId: string) {
    const newPassword = generateSecurePassword(10);
    const hash = await hashPassword(newPassword);
    const user = await superAdminProperty.updateUserPassword(userId, hash, newPassword);
    pushLiveLog("WARN", "SuperAdmin", `Password reset for user ${user.username}`);
    return {
      userId: user.id,
      username: user.username,
      newPassword,
    };
  },

  async batchGenerateCredentials(instituteId: string) {
    const users = await superAdminProperty.getInstituteUsers(instituteId);
    let updatedCount = 0;
    for (const u of users) {
      if (!u.credentialPreview) {
        const pwd = generateSecurePassword(10);
        const hash = await hashPassword(pwd);
        await superAdminProperty.updateUserPassword(u.id, hash, pwd);
        updatedCount++;
      }
    }
    pushLiveLog("INFO", "SuperAdmin", `Batch credential sync for institute ${instituteId}: ${updatedCount} generated`);
    return { totalUsers: users.length, generatedCount: updatedCount };
  },

  generateSampleExcelBuffer(): Buffer {
    const sampleRows = [
      {
        "نام و نام خانوادگی": "دکتر مهران راد",
        "نقش": "مشاور",
        "شماره موبایل": "09123334455",
        "پایه تحصیلی": "",
        "رشته تحصیلی": "تجربی",
        "شماره موبایل مشاور": "",
        "رمز عبور اولیه": "",
      },
      {
        "نام و نام خانوادگی": "کیانوش فرهادی",
        "نقش": "دانش‌آموز",
        "شماره موبایل": "09126667788",
        "پایه تحصیلی": "دوازدهم",
        "رشته تحصیلی": "تجربی",
        "شماره موبایل مشاور": "09123334455",
        "رمز عبور اولیه": "",
      },
      {
        "نام و نام خانوادگی": "نگین بهرامی",
        "نقش": "دانش‌آموز",
        "شماره موبایل": "09126667799",
        "پایه تحصیلی": "یازدهم",
        "رشته تحصیلی": "ریاضی",
        "شماره موبایل مشاور": "09123334455",
        "رمز عبور اولیه": "Tz#2026!n",
      },
    ];

    const guideRows = [
      { "ستون": "نام و نام خانوادگی", "توضیح": "اجباری - نام کامل فارسی کاربر" },
      { "ستون": "نقش", "توضیح": "یکی از مقادیر: رئیس موسسه | مشاور | دانش‌آموز" },
      { "ستون": "شماره موبایل", "توضیح": "اجباری - ۱۱ رقم شروع با 09 (نام کاربری پیش‌فرض)" },
      { "ستون": "پایه تحصیلی", "توضیح": "برای دانش‌آموز: دهم | یازدهم | دوازدهم | فارغ‌التحصیل" },
      { "ستون": "رشته تحصیلی", "توضیح": "تجربی | ریاضی | انسانی" },
      { "ستون": "شماره موبایل مشاور", "توضیح": "برای اتصال خودکار دانش‌آموز به مشاور مربوطه" },
      { "ستون": "رمز عبور اولیه", "توضیح": "اختیاری - در صورت خالی بودن، سیستم رمز امن تصادفی می‌سازد" },
    ];

    const wb = XLSX.utils.book_new();
    const wsData = XLSX.utils.json_to_sheet(sampleRows);
    const wsGuide = XLSX.utils.json_to_sheet(guideRows);
    XLSX.utils.book_append_sheet(wb, wsData, "لیست کاربران");
    XLSX.utils.book_append_sheet(wb, wsGuide, "راهنمای تکمیل");
    return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  },

  async importExcelBase64(instituteId: string, fileBase64: string, dryRun = true) {
    const institute = await superAdminProperty.getInstituteById(instituteId);
    if (!institute) throw new AppError("NOT_FOUND");

    let wb: XLSX.WorkBook;
    try {
      const cleanBase64 = fileBase64.includes(",") ? fileBase64.split(",")[1] : fileBase64;
      const buf = Buffer.from(cleanBase64, "base64");
      wb = XLSX.read(buf, { type: "buffer" });
    } catch {
      throw new AppError("EXCEL_INVALID");
    }

    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) throw new AppError("EXCEL_INVALID");
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheetName]);
    if (rows.length === 0) throw new AppError("EXCEL_INVALID");

    const existingUsers = await superAdminProperty.getInstituteUsers(instituteId);
    const existingPhones = new Set(existingUsers.map((u) => u.phone));
    const consultantByPhone = new Map<string, string>();
    for (const u of existingUsers) {
      if (u.role === "CONSULTANT" || (u.role === "INSTITUTE_DIRECTOR" && u.isAlsoConsultant)) {
        consultantByPhone.set(u.phone, u.id);
      }
    }

    const validRows: Array<{
      rowNumber: number;
      fullName: string;
      role: string;
      phone: string;
      grade?: string;
      field?: string;
      consultantPhone?: string;
      password: string;
    }> = [];
    const invalidRows: Array<{ rowNumber: number; phone: string; reason: string }> = [];

    rows.forEach((raw, idx) => {
      const rowNum = idx + 2;
      const fullName = String(raw["نام و نام خانوادگی"] || raw["fullName"] || "").trim();
      const roleFa = String(raw["نقش"] || raw["role"] || "دانش‌آموز").trim();
      const phone = String(raw["شماره موبایل"] || raw["phone"] || "").replace(/\s+/g, "");
      const grade = String(raw["پایه تحصیلی"] || raw["grade"] || "دوازدهم").trim();
      const field = String(raw["رشته تحصیلی"] || raw["field"] || "تجربی").trim();
      const consultantPhone = String(raw["شماره موبایل مشاور"] || raw["consultantPhone"] || "").trim();
      const password = String(raw["رمز عبور اولیه"] || raw["password"] || "").trim() || generateSecurePassword(9);

      let role = "STUDENT";
      if (roleFa.includes("مدیر") || roleFa.includes("رئیس") || roleFa === "INSTITUTE_DIRECTOR") {
        role = "INSTITUTE_DIRECTOR";
      } else if (roleFa.includes("مشاور") || roleFa === "CONSULTANT") {
        role = "CONSULTANT";
      }

      if (fullName.length < 3) {
        invalidRows.push({ rowNumber: rowNum, phone, reason: "نام و نام خانوادگی نامعتبر یا خالی است" });
        return;
      }
      if (!/^09\d{9}$/.test(phone)) {
        invalidRows.push({ rowNumber: rowNum, phone, reason: "شماره موبایل معتبر (۱۱ رقم با 09) نیست" });
        return;
      }
      if (existingPhones.has(phone)) {
        invalidRows.push({ rowNumber: rowNum, phone, reason: "شماره موبایل قبلاً در سیستم ثبت شده است" });
        return;
      }

      existingPhones.add(phone);
      validRows.push({ rowNumber: rowNum, fullName, role, phone, grade, field, consultantPhone, password });
    });

    if (dryRun) {
      return {
        dryRun: true,
        totalRows: rows.length,
        validCount: validRows.length,
        invalidCount: invalidRows.length,
        invalidRows,
        preview: validRows.slice(0, 15).map((r) => ({
          rowNumber: r.rowNumber,
          fullName: r.fullName,
          role: ROLE_LABELS_FA[r.role],
          phone: r.phone,
        })),
      };
    }

    // Commit valid rows: directors & consultants first, then students
    const ordered = [
      ...validRows.filter((r) => r.role !== "STUDENT"),
      ...validRows.filter((r) => r.role === "STUDENT"),
    ];

    let importedCount = 0;
    for (const row of ordered) {
      const hash = await hashPassword(row.password);
      const consultantId =
        row.role === "STUDENT" && row.consultantPhone
          ? consultantByPhone.get(row.consultantPhone)
          : undefined;
      const created = await superAdminProperty.createUser({
        instituteId,
        role: row.role,
        fullName: row.fullName,
        phone: row.phone,
        username: makeUsernameFromPhone(row.role, row.phone),
        passwordHash: hash,
        credentialPreview: row.password,
        grade: row.grade,
        field: row.field,
        consultantId,
      });
      if (row.role === "CONSULTANT" || row.role === "INSTITUTE_DIRECTOR") {
        consultantByPhone.set(created.phone, created.id);
      }
      importedCount++;
    }

    pushLiveLog("INFO", "ExcelImport", `Imported ${importedCount} users into ${institute.name}`);
    return {
      dryRun: false,
      importedCount,
      invalidCount: invalidRows.length,
      invalidRows,
    };
  },

  async exportAlphabeticalCredentialsExcel(instituteId: string): Promise<{ filename: string; buffer: Buffer }> {
    const institute = await superAdminProperty.getInstituteById(instituteId);
    if (!institute) throw new AppError("NOT_FOUND");
    const users = sortPersianAlpha(await superAdminProperty.getInstituteUsers(instituteId));

    const rows = users.map((u, idx) => ({
      "ردیف": idx + 1,
      "نام و نام خانوادگی": u.fullName,
      "نقش کاربری": ROLE_LABELS_FA[u.role] || u.role,
      "نام کاربری": u.username,
      "شماره موبایل": u.phone,
      "رمز عبور": u.credentialPreview || "تغییر داده شده توسط کاربر",
      "مشاور اختصاصی": u.studentRoster[0]?.consultant.fullName || "-",
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "رمزهای عبور الفبایی");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return {
      filename: `tarazyab-credentials-${institute.code.toLowerCase()}.xlsx`,
      buffer,
    };
  },

  async impersonateUser(superAdminId: string, targetUserId: string) {
    const target = await superAdminProperty.findUserByIdWithInstitute(targetUserId);
    if (!target || !target.isActive) throw new AppError("NOT_FOUND");
    pushLiveLog("WARN", "Audit:Impersonation", `SuperAdmin ${superAdminId.slice(0, 8)} impersonated ${target.username} (${target.role})`);
    return issueAuthTokens(target, superAdminId);
  },

  async resolveError(errorId: string) {
    return superAdminProperty.resolveTelemetryError(errorId);
  },

  async updateLead(leadId: string, status: string) {
    return superAdminProperty.updateLeadStatus(leadId, status);
  },
};
