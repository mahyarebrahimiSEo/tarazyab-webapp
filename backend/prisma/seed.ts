import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/utils/password-hasher.util";
import { getTodayDateStr } from "../src/utils/tracking-code.util";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding TarazYab database with realistic Iranian Konkur demo data...");

  // Clean existing records in safe FK order
  await prisma.supportTicket.deleteMany();
  await prisma.errorTelemetryLog.deleteMany();
  await prisma.inboundLead.deleteMany();
  await prisma.satisfactionPoll.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.pomodoroSession.deleteMany();
  await prisma.examScore.deleteMany();
  await prisma.scheduledExam.deleteMany();
  await prisma.habitTracker.deleteMany();
  await prisma.dailyReport.deleteMany();
  await prisma.studyTask.deleteMany();
  await prisma.studyPlan.deleteMany();
  await prisma.onboardingSurvey.deleteMany();
  await prisma.consultantStudent.deleteMany();
  await prisma.user.deleteMany();
  await prisma.cohort.deleteMany();
  await prisma.institute.deleteMany();

  const todayStr = getTodayDateStr();

  // 1. Institutes (Multi-Tenant)
  const andisheh = await prisma.institute.create({
    data: {
      name: "آموزشگاه اندیشه برتر",
      code: "ANDISHEH",
      domain: "andisheh.tarazyab.ir",
      plan: "Enterprise",
      seatLimit: 500,
      expiresAt: new Date("2027-06-21"),
    },
  });

  const pars = await prisma.institute.create({
    data: {
      name: "موسسه کنکور پارس",
      code: "PARS",
      domain: "pars.tarazyab.ir",
      plan: "Pro",
      seatLimit: 250,
      expiresAt: new Date("2027-03-20"),
    },
  });

  // 2. Cohorts
  const cohortTajrobi12 = await prisma.cohort.create({
    data: {
      instituteId: andisheh.id,
      name: "دوازدهم تجربی الف (ویژه رتبه‌های برتر)",
      grade: "دوازدهم",
      field: "تجربی",
      academicYear: "1404-1405",
    },
  });

  const cohortRiazi12 = await prisma.cohort.create({
    data: {
      instituteId: andisheh.id,
      name: "دوازدهم ریاضی و فیزیک",
      grade: "دوازدهم",
      field: "ریاضی",
      academicYear: "1404-1405",
    },
  });

  // 3. Passwords hashed with Argon2id + Pepper
  const [adminHash, directorHash, consultantHash, studentHash, newStudentHash] = await Promise.all([
    hashPassword("Admin@1405"),
    hashPassword("Director@1405"),
    hashPassword("Consultant@1405"),
    hashPassword("Student@1405"),
    hashPassword("NewStudent@1405"),
  ]);

  // 4. Super Admin
  await prisma.user.create({
    data: {
      username: "superadmin",
      phone: "09120000000",
      fullName: "مهیار (توسعه‌دهنده و سوپرادمین)",
      passwordHash: adminHash,
      credentialPreview: "Admin@1405",
      role: "SUPER_ADMIN",
      isAlsoConsultant: false,
      hasCompletedOnboarding: true,
    },
  });

  // 5. Institute Directors
  const directorAndisheh = await prisma.user.create({
    data: {
      instituteId: andisheh.id,
      username: "director.andisheh",
      phone: "09121111111",
      fullName: "مهندس امیرحسین رضایی",
      passwordHash: directorHash,
      credentialPreview: "Director@1405",
      role: "INSTITUTE_DIRECTOR",
      isAlsoConsultant: true, // Hybrid capability active!
      hasCompletedOnboarding: true,
    },
  });

  await prisma.user.create({
    data: {
      instituteId: pars.id,
      username: "director.pars",
      phone: "09121112222",
      fullName: "استاد فریدون شمس",
      passwordHash: directorHash,
      credentialPreview: "Director@1405",
      role: "INSTITUTE_DIRECTOR",
      isAlsoConsultant: true,
      hasCompletedOnboarding: true,
    },
  });

  // 6. Consultants
  const consultantNaderi = await prisma.user.create({
    data: {
      instituteId: andisheh.id,
      username: "dr.naderi",
      phone: "09122222222",
      fullName: "دکتر سهراب نادری",
      passwordHash: consultantHash,
      credentialPreview: "Consultant@1405",
      role: "CONSULTANT",
      hasCompletedOnboarding: true,
    },
  });

  const consultantTehrani = await prisma.user.create({
    data: {
      instituteId: andisheh.id,
      username: "ostad.tehrani",
      phone: "09122223333",
      fullName: "استاد مریم تهرانی",
      passwordHash: consultantHash,
      credentialPreview: "Consultant@1405",
      role: "CONSULTANT",
      hasCompletedOnboarding: true,
    },
  });

  // 7. Students
  const arman = await prisma.user.create({
    data: {
      instituteId: andisheh.id,
      cohortId: cohortTajrobi12.id,
      username: "arman.rezaei",
      phone: "09123333333",
      parentPhone: "09129991122",
      fullName: "آرمان رضایی",
      passwordHash: studentHash,
      credentialPreview: "Student@1405",
      role: "STUDENT",
      hasCompletedOnboarding: true,
      grade: "دوازدهم",
      field: "تجربی",
      targetTaraz: 7200,
      currentStreak: 14,
    },
  });

  const niloufar = await prisma.user.create({
    data: {
      instituteId: andisheh.id,
      cohortId: cohortTajrobi12.id,
      username: "niloufar.karimi",
      phone: "09124444444",
      parentPhone: "09129993344",
      fullName: "نیلوفر کریمی",
      passwordHash: newStudentHash,
      credentialPreview: "NewStudent@1405",
      role: "STUDENT",
      hasCompletedOnboarding: false, // Triggers 6-Axis Diagnostic Onboarding Wizard on first login!
      grade: "دوازدهم",
      field: "تجربی",
      targetTaraz: 7000,
      currentStreak: 0,
    },
  });

  const sara = await prisma.user.create({
    data: {
      instituteId: andisheh.id,
      cohortId: cohortTajrobi12.id,
      username: "sara.mohammadi",
      phone: "09125555555",
      parentPhone: "09129995566",
      fullName: "سارا محمدی",
      passwordHash: studentHash,
      credentialPreview: "Student@1405",
      role: "STUDENT",
      hasCompletedOnboarding: true,
      grade: "دوازدهم",
      field: "تجربی",
      targetTaraz: 6800,
      currentStreak: 8,
    },
  });

  const bahram = await prisma.user.create({
    data: {
      instituteId: andisheh.id,
      cohortId: cohortRiazi12.id,
      username: "bahram.sharifi",
      phone: "09126666666",
      parentPhone: "09129997788",
      fullName: "بهرام شریفی",
      passwordHash: studentHash,
      credentialPreview: "Student@1405",
      role: "STUDENT",
      hasCompletedOnboarding: true,
      grade: "دوازدهم",
      field: "ریاضی",
      targetTaraz: 6900,
      currentStreak: 2,
    },
  });

  const pouya = await prisma.user.create({
    data: {
      instituteId: andisheh.id,
      cohortId: cohortTajrobi12.id,
      username: "pouya.hosseini",
      phone: "09127777777",
      parentPhone: "09129998899",
      fullName: "پویا حسینی",
      passwordHash: studentHash,
      credentialPreview: "Student@1405",
      role: "STUDENT",
      hasCompletedOnboarding: true,
      grade: "فارغ‌التحصیل",
      field: "تجربی",
      targetTaraz: 7400,
      currentStreak: 21,
    },
  });

  // 8. Consultant-Student Mappings
  await prisma.consultantStudent.createMany({
    data: [
      { instituteId: andisheh.id, consultantId: consultantNaderi.id, studentId: arman.id },
      { instituteId: andisheh.id, consultantId: consultantNaderi.id, studentId: niloufar.id },
      { instituteId: andisheh.id, consultantId: consultantNaderi.id, studentId: sara.id },
      { instituteId: andisheh.id, consultantId: consultantTehrani.id, studentId: bahram.id },
      // Hybrid Director's VIP student!
      { instituteId: andisheh.id, consultantId: directorAndisheh.id, studentId: pouya.id },
      { instituteId: andisheh.id, consultantId: directorAndisheh.id, studentId: arman.id },
    ],
  });

  // 9. 6-Axis Diagnostic Onboarding Survey for Arman
  await prisma.onboardingSurvey.create({
    data: {
      instituteId: andisheh.id,
      studentId: arman.id,
      consultantId: consultantNaderi.id,
      isReviewed: true,
      answersJson: JSON.stringify({
        academicBaseline: {
          schoolType: "استعدادهای درخشان (سمپاد)",
          gpa10: 19.45,
          gpa11: 19.2,
          gpa12: null,
          quota: "منطقه ۲",
          konkurExperienceYears: 1,
        },
        goals: {
          targetMajors: ["پزشکی", "دندانپزشکی", "داروسازی"],
          targetUniversities: ["دانشگاه علوم پزشکی تهران", "شهید بهشتی"],
          targetTaraz: 7200,
          motivationLevel: 9,
        },
        timeBudget: {
          schoolDepartureTime: "07:00",
          schoolArrivalTime: "14:15",
          sleepTime: "23:30",
          wakeTime: "06:15",
          peakFocusTime: "صبح زود",
          currentDailyStudyHoursSchool: 5.5,
          currentDailyStudyHoursHoliday: 9.5,
          fixedClasses: [
            { subject: "زیست‌شناسی", provider: "کلاسینو", day: "دوشنبه", time: "16:00-19:00" },
            { subject: "فیزیک", provider: "تاملند", day: "چهارشنبه", time: "17:00-19:30" },
          ],
        },
        subjectAssessment: {
          mockExamProvider: "کانون قلم‌چی",
          lastAverageTaraz: 6650,
          strongSubjects: ["زیست‌شناسی", "شیمی"],
          weakSubjects: ["فیزیک (الکتریسیته ساکن)", "ریاضی (مثلثات)"],
          confidence: { زیست: 85, شیمی: 78, ریاضی: 62, فیزیک: 54 },
          examMainChallenge: "کمبود وقت در دفترچه دوم",
        },
        resources: {
          existingBooks: [
            { subject: "زیست‌شناسی", title: "زیست‌شناسی جامع خیلی سبز" },
            { subject: "فیزیک", title: "فیزیک میکرو گاج" },
            { subject: "شیمی", title: "شیمی مبتکران دوازدهم" },
          ],
          willingToBuyNew: true,
        },
        habitsAndPsychology: {
          learningStyle: "عملی و تست‌محور",
          focusSessionMinutes: 60,
          screenTimeHours: 1.5,
          mainDistraction: "تلگرام و کانال‌های درسی",
          perfectionismLevel: "متوسط",
          medicalNotes: "بدون مشکل خاص",
        },
      }),
    },
  });

  // 10. Rich 7-Day Weekly Study Plans
  const armanPlan = await prisma.studyPlan.create({
    data: {
      instituteId: andisheh.id,
      studentId: arman.id,
      consultantId: consultantNaderi.id,
      weekStart: todayStr,
      weekLabel: "هفته سوم آبان — بودجه‌بندی قلم‌چی",
      consultantNotes: "روی تست‌های زمان‌دار فیزیک و مرور زیست دوازدهم تمرکز ویژه داشته باش.",
    },
  });

  const armanTasks = [
    // Day 0 (شنبه) & today fallback
    { dayOfWeek: 0, subject: "زیست‌شناسی ۳", topic: "فصل ۱ • مولکول‌های اطلاعاتی (گفتار ۲)", resourceTitle: "زیست جامع خیلی سبز", targetMins: 90, targetTests: 45, status: "COMPLETED", completedMins: 90, completedTests: 45 },
    { dayOfWeek: 0, subject: "فیزیک ۳", topic: "فصل ۱ • حرکت‌شناسی (نمودار مکان-زمان)", resourceTitle: "فیزیک میکرو گاج", targetMins: 90, targetTests: 35, status: "COMPLETED", completedMins: 90, completedTests: 35 },
    { dayOfWeek: 0, subject: "شیمی ۳", topic: "فصل ۱ • اسید و باز (محاسبات pH)", resourceTitle: "شیمی مبتکران", targetMins: 75, targetTests: 30, status: "COMPLETED", completedMins: 75, completedTests: 30 },
    { dayOfWeek: 0, subject: "ریاضی ۳", topic: "فصل ۲ • مثلثات و معادلات مثلثاتی", resourceTitle: "ریاضی مهر و ماه", targetMins: 75, targetTests: 25, status: "NOT_STARTED", completedMins: 0, completedTests: 0, studentNotes: "سوالات بخش معادلات نیاز به مرور دارد" },
    // Day 1..6 across the week
    { dayOfWeek: 1, subject: "ریاضی ۳", topic: "حد و پیوستگی (تست زمان‌دار)", resourceTitle: "ریاضی مهر و ماه", targetMins: 90, targetTests: 30, status: "COMPLETED", completedMins: 90, completedTests: 30 },
    { dayOfWeek: 1, subject: "زیست‌شناسی ۲", topic: "تنظیم عصبی و حواس", resourceTitle: "زیست پینوکیو", targetMins: 90, targetTests: 40, status: "COMPLETED", completedMins: 90, completedTests: 40 },
    { dayOfWeek: 2, subject: "شیمی ۲", topic: "استوکیومتری و محلول‌ها", resourceTitle: "شیمی خیلی سبز", targetMins: 90, targetTests: 35, status: "COMPLETED", completedMins: 90, completedTests: 35 },
    { dayOfWeek: 2, subject: "فیزیک ۱", topic: "کار، انرژی و توان", resourceTitle: "فیزیک میکرو گاج", targetMins: 75, targetTests: 30, status: "IN_PROGRESS", completedMins: 40, completedTests: 15 },
    { dayOfWeek: 3, subject: "زیست‌شناسی ۳", topic: "جریان اطلاعات در یاخته (رونویسی)", resourceTitle: "زیست جامع خیلی سبز", targetMins: 105, targetTests: 50, status: "NOT_STARTED", completedMins: 0, completedTests: 0 },
    { dayOfWeek: 4, subject: "فیزیک ۳", topic: "دینامیک و قوانین نیوتن", resourceTitle: "فیزیک میکرو گاج", targetMins: 90, targetTests: 35, status: "NOT_STARTED", completedMins: 0, completedTests: 0 },
    { dayOfWeek: 5, subject: "مرور جامع", topic: "آزمونک شبیه‌ساز + تحلیل غلط‌ها", resourceTitle: "دفترچه مرور", targetMins: 120, targetTests: 60, status: "NOT_STARTED", completedMins: 0, completedTests: 0 },
    { dayOfWeek: 6, subject: "آزمون قلم‌چی", topic: "شرکت در آزمون و تحلیل کامل کارنامه", resourceTitle: "دفترچه قلم‌چی", targetMins: 180, targetTests: 100, status: "NOT_STARTED", completedMins: 0, completedTests: 0 },
  ];

  // Also ensure today's exact weekday has 4 vivid tasks for Arman
  const jsToday = new Date();
  const tehranDow = (new Date(jsToday.getTime() + 3.5 * 3600 * 1000).getUTCDay() + 1) % 7;

  await prisma.studyTask.createMany({
    data: armanTasks.map((t, idx) => ({
      planId: armanPlan.id,
      dayOfWeek: t.dayOfWeek === 0 ? tehranDow : t.dayOfWeek === tehranDow ? 0 : t.dayOfWeek,
      dateStr: todayStr,
      subject: t.subject,
      topic: t.topic,
      resourceTitle: t.resourceTitle,
      targetMins: t.targetMins,
      targetTests: t.targetTests,
      status: t.status,
      completedMins: t.completedMins,
      completedTests: t.completedTests,
      studentNotes: t.studentNotes || null,
      orderIndex: idx,
    })),
  });

  // Sara's plan (IN_PROGRESS)
  const saraPlan = await prisma.studyPlan.create({
    data: {
      instituteId: andisheh.id,
      studentId: sara.id,
      consultantId: consultantNaderi.id,
      weekStart: todayStr,
      weekLabel: "هفته سوم آبان",
    },
  });
  await prisma.studyTask.createMany({
    data: [
      { planId: saraPlan.id, dayOfWeek: tehranDow, dateStr: todayStr, subject: "زیست‌شناسی ۳", topic: "فصل ۱", targetMins: 90, targetTests: 40, status: "COMPLETED", completedMins: 90, completedTests: 40 },
      { planId: saraPlan.id, dayOfWeek: tehranDow, dateStr: todayStr, subject: "شیمی ۳", topic: "اسید و باز", targetMins: 90, targetTests: 30, status: "NOT_STARTED", completedMins: 0, completedTests: 0 },
    ],
  });

  // Pouya's plan (COMPLETED for Director Hybrid Mode)
  const pouyaPlan = await prisma.studyPlan.create({
    data: {
      instituteId: andisheh.id,
      studentId: pouya.id,
      consultantId: directorAndisheh.id,
      weekStart: todayStr,
      weekLabel: "هفته ویژه رتبه‌های برتر",
    },
  });
  await prisma.studyTask.createMany({
    data: [
      { planId: pouyaPlan.id, dayOfWeek: tehranDow, dateStr: todayStr, subject: "زیست‌شناسی جامع", topic: "ترکیبی ژنتیک و تنفس سلولی", targetMins: 120, targetTests: 60, status: "COMPLETED", completedMins: 120, completedTests: 60 },
      { planId: pouyaPlan.id, dayOfWeek: tehranDow, dateStr: todayStr, subject: "فیزیک جامع", topic: "آزمونک زمان‌دار سینماتیک", targetMins: 90, targetTests: 45, status: "COMPLETED", completedMins: 90, completedTests: 45 },
    ],
  });

  // 11. Daily Reports & Counselor Feedback
  await prisma.dailyReport.createMany({
    data: [
      {
        instituteId: andisheh.id,
        studentId: arman.id,
        dateStr: todayStr,
        totalStudyMins: 255,
        totalTests: 110,
        correctTests: 89,
        wrongTests: 14,
        feedbackText: "آفرین آرمان! روند زیست و شیمی این هفته فوق‌العاده بود. فردا ۲۰ تست زمان‌دار اضافه از حرکت‌شناسی فیزیک بزن تا سرعتت در دفترچه دوم بالا بره.",
        feedbackAt: new Date(),
        verifiedAt: new Date(),
      },
      {
        instituteId: andisheh.id,
        studentId: arman.id,
        dateStr: "2026-11-27",
        totalStudyMins: 420,
        totalTests: 145,
        correctTests: 118,
        wrongTests: 18,
      },
      {
        instituteId: andisheh.id,
        studentId: pouya.id,
        dateStr: todayStr,
        totalStudyMins: 510,
        totalTests: 185,
        feedbackText: "فوق‌العاده بود پویا، همین نظم را تا آزمون جمعه حفظ کن.",
        feedbackAt: new Date(),
        verifiedAt: new Date(),
      },
      {
        instituteId: andisheh.id,
        studentId: sara.id,
        dateStr: todayStr,
        totalStudyMins: 180,
        totalTests: 65,
      },
    ],
  });

  // 12. Habit Trackers for Arman
  await prisma.habitTracker.createMany({
    data: [
      { instituteId: andisheh.id, studentId: arman.id, title: "سحرخیزی قبل از ساعت ۶:۳۰", currentStreak: 14, bestStreak: 14, completedToday: true, lastCheckedDate: todayStr },
      { instituteId: andisheh.id, studentId: arman.id, title: "مرور ۳۰ لغت انگلیسی و قرابت", currentStreak: 9, bestStreak: 12, completedToday: true, lastCheckedDate: todayStr },
      { instituteId: andisheh.id, studentId: arman.id, title: "تحلیل تست‌های غلط شبانه", currentStreak: 6, bestStreak: 10, completedToday: false },
      { instituteId: andisheh.id, studentId: arman.id, title: "ورزش کششی ۱۵ دقیقه‌ای", currentStreak: 4, bestStreak: 7, completedToday: false },
    ],
  });

  // 13. Exam Scores History (5 ascending exams for Arman)
  const armanExams = [
    { examDate: "1404-07-04", examProvider: "کانون قلم‌چی", examTitle: "آزمون ۴ مهر", overallTaraz: 6180, regionalRank: 3420, subjects: [{ subject: "زیست", percent: 68 }, { subject: "شیمی", percent: 62 }, { subject: "فیزیک", percent: 48 }, { subject: "ریاضی", percent: 51 }] },
    { examDate: "1404-07-18", examProvider: "کانون قلم‌چی", examTitle: "آزمون ۱۸ مهر", overallTaraz: 6390, regionalRank: 2810, subjects: [{ subject: "زیست", percent: 72 }, { subject: "شیمی", percent: 66 }, { subject: "فیزیک", percent: 50 }, { subject: "ریاضی", percent: 55 }] },
    { examDate: "1404-08-02", examProvider: "ماز", examTitle: "آزمون ۲ آبان ماز", overallTaraz: 6510, regionalRank: 2290, subjects: [{ subject: "زیست", percent: 75 }, { subject: "شیمی", percent: 71 }, { subject: "فیزیک", percent: 46 }, { subject: "ریاضی", percent: 59 }] },
    { examDate: "1404-08-16", examProvider: "کانون قلم‌چی", examTitle: "آزمون ۱۶ آبان", overallTaraz: 6610, regionalRank: 1940, subjects: [{ subject: "زیست", percent: 78 }, { subject: "شیمی", percent: 73 }, { subject: "فیزیک", percent: 49 }, { subject: "ریاضی", percent: 61 }] },
    { examDate: "1404-08-30", examProvider: "کانون قلم‌چی", examTitle: "آزمون ۳۰ آبان", overallTaraz: 6850, regionalRank: 1420, subjects: [{ subject: "زیست", percent: 81 }, { subject: "شیمی", percent: 76 }, { subject: "فیزیک", percent: 52 }, { subject: "ریاضی", percent: 64 }] },
  ];

  await prisma.examScore.createMany({
    data: armanExams.map((ex) => ({
      instituteId: andisheh.id,
      studentId: arman.id,
      examProvider: ex.examProvider,
      examTitle: ex.examTitle,
      examDate: ex.examDate,
      overallTaraz: ex.overallTaraz,
      regionalRank: ex.regionalRank,
      subjectBreakdownJson: JSON.stringify(ex.subjects),
    })),
  });

  // Scheduled upcoming exam (enables Smart Post-Exam Modal in Arman's dashboard!)
  await prisma.scheduledExam.create({
    data: {
      instituteId: andisheh.id,
      studentId: arman.id,
      consultantId: consultantNaderi.id,
      examProvider: "کانون قلم‌چی",
      examTitle: "آزمون جامع قلم‌چی — جمعه ۱۴ آذر",
      examDate: "1404-09-14",
      isCompleted: false,
    },
  });

  // 14. Announcements & NPS Satisfaction Polls
  await prisma.announcement.create({
    data: {
      instituteId: andisheh.id,
      authorId: directorAndisheh.id,
      title: "شروع اردوی جمع‌بندی نیم‌سال اول",
      message: "ثبت‌نام اردوی نوروزی و جمع‌بندی دی‌ماه از هفته آینده آغاز می‌شود. لطفاً گزارش‌های خود را منظم ثبت کنید.",
      channel: "BOTH",
      targetRole: "ALL",
    },
  });

  await prisma.satisfactionPoll.createMany({
    data: [
      { instituteId: andisheh.id, studentId: arman.id, consultantId: consultantNaderi.id, rating: 5, npsScore: 10, comment: "برنامه‌ریزی دقیق و پیگیری عالی دکتر نادری باعث رشد ۶۰۰ واحدی ترازم شد.", monthLabel: "آبان ۱۴۰۴" },
      { instituteId: andisheh.id, studentId: sara.id, consultantId: consultantNaderi.id, rating: 5, npsScore: 9, comment: "اپلیکیشن خیلی سریع است و تیک زدن گزارش کار وقت نمی‌گیرد.", monthLabel: "آبان ۱۴۰۴" },
      { instituteId: andisheh.id, studentId: pouya.id, consultantId: directorAndisheh.id, rating: 5, npsScore: 10, comment: "پشتیبانی مستقیم مهندس رضایی فوق‌العاده است.", monthLabel: "آبان ۱۴۰۴" },
    ],
  });

  // 15. Inbound Leads & Sample Telemetry Logs for Super Admin Console
  await prisma.inboundLead.createMany({
    data: [
      { directorName: "دکتر مجید شاکری", instituteName: "آکادمی نخبگان شرق (مشهد)", phone: "09151234567", estimatedStudents: 350, status: "NEW", notes: "درخواست دمو برای پانسیون مطالعاتی" },
      { directorName: "مهندس هدی حسینی", instituteName: "دبیرستان غیردولتی رازی (اصفهان)", phone: "09132345678", estimatedStudents: 180, status: "CONTACTED", notes: "جلسه آنلاین فردا ساعت ۱۵" },
      { directorName: "استاد کامران جلالی", instituteName: "مرکز مشاوره هدف (شیراز)", phone: "09173456789", estimatedStudents: 220, status: "CONVERTED", notes: "تبدیل به پلن Pro سالانه" },
    ],
  });

  await prisma.errorTelemetryLog.create({
    data: {
      ticketId: "#TRZ-4021",
      level: "WARN",
      code: "RATE_LIMITED",
      httpMethod: "POST",
      path: "/api/v1/auth/otp/request",
      userMessage: "تعداد درخواست‌های کد پیامکی بیش از حد مجاز بود.",
      stackTrace: "RateLimiterGuard: threshold=5 exceeded for IP 185.110.xx.xx",
      resolved: true,
    },
  });

  console.log("✅ Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
