import { z } from "zod";

export const loginPasswordSchema = z.object({
  identifier: z.string().min(3, "شماره موبایل یا نام کاربری را وارد کنید"),
  password: z.string().min(4, "رمز عبور را وارد کنید"),
});

export const otpRequestSchema = z.object({
  phone: z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر ایران (با ۰۹) وارد کنید"),
});

export const otpVerifySchema = z.object({
  phone: z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر وارد کنید"),
  code: z.string().length(6, "کد ۶ رقمی را کامل وارد کنید"),
});

export const supportTicketSchema = z.object({
  userPhone: z.string().optional(),
  errorCode: z.string().optional(),
  ticketId: z.string().optional(),
  note: z.string().min(3, "لطفاً شرح کوتاهی از مشکل بنویسید"),
});

export const onboardingSubmitSchema = z.object({
  answers: z.record(z.unknown()),
});

export const toggleTaskSchema = z.object({
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "SKIPPED"]),
  completedMins: z.number().int().min(0).max(720).optional(),
  completedTests: z.number().int().min(0).max(1000).optional(),
  studentNotes: z.string().max(500).optional(),
});

export const addPersonalTaskSchema = z.object({
  subject: z.string().min(2),
  topic: z.string().min(2),
  targetMins: z.number().int().min(10).max(360).default(60),
  targetTests: z.number().int().min(0).max(300).default(20),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
});

export const pomodoroSessionSchema = z.object({
  taskId: z.string().optional(),
  durationMins: z.number().int().min(1).max(180),
  soundscape: z.string().default("lofi"),
});

export const habitCreateSchema = z.object({
  title: z.string().min(2, "عنوان عادت را وارد کنید").max(100),
});

export const submitExamScoreSchema = z.object({
  scheduledExamId: z.string().optional(),
  examProvider: z.string().min(2),
  examTitle: z.string().min(2).default("آزمون آزمایشی"),
  examDate: z.string().min(6),
  overallTaraz: z.number().int().min(1000).max(12000),
  regionalRank: z.number().int().min(1).optional(),
  nationalRank: z.number().int().min(1).optional(),
  subjectBreakdown: z.array(
    z.object({
      subject: z.string(),
      percent: z.number().min(-34).max(100),
      taraz: z.number().int().optional(),
    })
  ),
});

export const createStudentByConsultantSchema = z.object({
  fullName: z.string().min(3, "نام و نام خانوادگی داوطلب را وارد کنید"),
  phone: z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر وارد کنید"),
  parentPhone: z.string().optional(),
  grade: z.string().default("دوازدهم"),
  field: z.string().default("تجربی"),
  cohortId: z.string().optional(),
  password: z.string().min(6, "رمز عبور حداقل باید ۶ کاراکتر باشد").optional(),
  targetTaraz: z.number().int().min(4000).max(10000).default(7000),
});

export const upsertPlanTaskSchema = z.object({
  studentId: z.string(),
  dayOfWeek: z.number().int().min(0).max(6),
  subject: z.string().min(1),
  topic: z.string().min(1),
  resourceTitle: z.string().optional(),
  targetMins: z.number().int().min(15).max(360).default(90),
  targetTests: z.number().int().min(0).max(300).default(30),
});

export const updatePlanTaskSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  subject: z.string().min(1).optional(),
  topic: z.string().min(1).optional(),
  resourceTitle: z.string().optional(),
  targetMins: z.number().int().min(15).max(360).optional(),
  targetTests: z.number().int().min(0).max(300).optional(),
});

export const sendFeedbackSchema = z.object({
  studentId: z.string(),
  dateStr: z.string().optional(),
  feedbackText: z.string().max(2000).optional(),
  feedbackAudioUrl: z.string().max(4_000_000).optional(), // base64 audio blob or URL
});

export const scheduleExamSchema = z.object({
  studentId: z.string(),
  examProvider: z.string().min(2),
  examTitle: z.string().min(2),
  examDate: z.string().min(6),
});

export const broadcastAnnouncementSchema = z.object({
  title: z.string().min(2),
  message: z.string().min(4),
  channel: z.enum(["IN_APP", "SMS", "BOTH"]).default("BOTH"),
  targetRole: z.enum(["ALL", "STUDENT", "CONSULTANT"]).default("ALL"),
});

export const reassignStudentSchema = z.object({
  studentId: z.string(),
  newConsultantId: z.string(),
});

export const createInstituteSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2),
  domain: z.string().min(3),
  plan: z.enum(["Starter", "Pro", "Enterprise"]).default("Pro"),
  seatLimit: z.number().int().min(10).max(10000).default(250),
  directorName: z.string().min(3),
  directorPhone: z.string().regex(/^09\d{9}$/),
  directorPassword: z.string().min(6).optional(),
  isAlsoConsultant: z.boolean().default(true),
});

export const createUserByAdminSchema = z.object({
  instituteId: z.string(),
  role: z.enum(["INSTITUTE_DIRECTOR", "CONSULTANT", "STUDENT"]),
  fullName: z.string().min(3),
  phone: z.string().regex(/^09\d{9}$/),
  username: z.string().min(3).optional(),
  password: z.string().min(6).optional(),
  grade: z.string().optional(),
  field: z.string().optional(),
  consultantId: z.string().optional(),
  isAlsoConsultant: z.boolean().optional(),
});
