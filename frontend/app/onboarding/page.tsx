"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { apiFetch, AuthUser, FriendlyApiError } from "@/lib/api";
import { useUiFeedback } from "@/components/providers";

const STEPS = [
  { id: 1, title: "سوابق تحصیلی" },
  { id: 2, title: "هدف‌گذاری" },
  { id: 3, title: "زمان و کلاس‌ها" },
  { id: 4, title: "خودارزیابی دروس" },
  { id: 5, title: "منابع و کتاب‌ها" },
  { id: 6, title: "عادات مطالعه" },
];

const CHALLENGING_TOPICS = [
  "مثلثات",
  "الکتریسیته ساکن",
  "استوکیومتری",
  "ژنتیک",
  "تابع و حد",
  "حرکت‌شناسی",
  "اسید و باز",
  "آرایه‌های ادبی",
];

interface ResourceItem {
  id: string;
  title: string;
  publisher: string;
  subject: string;
}

export default function OnboardingWizardPage() {
  const router = useRouter();
  const { showError, showToast } = useUiFeedback();

  const [step, setStep] = useState(1);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [catalogBooks, setCatalogBooks] = useState<ResourceItem[]>([]);

  // 6-Axis Form State (Doc 08 Schema)
  const [schoolType, setSchoolType] = useState("نمونه دولتی");
  const [gpa10, setGpa10] = useState("19.10");
  const [gpa11, setGpa11] = useState("18.85");
  const [quota, setQuota] = useState("منطقه ۲");
  const [experienceYears, setExperienceYears] = useState("اولین سال جدی کنکور");

  const [targetMajor1, setTargetMajor1] = useState("پزشکی");
  const [targetMajor2, setTargetMajor2] = useState("دندانپزشکی");
  const [targetUni, setTargetUni] = useState("دانشگاه‌های برتر پایتخت");
  const [targetTaraz, setTargetTaraz] = useState(7200);
  const [motivation, setMotivation] = useState(9);

  const [schoolArrival, setSchoolArrival] = useState("14:30");
  const [sleepTime, setSleepTime] = useState("23:30");
  const [wakeTime, setWakeTime] = useState("06:30");
  const [peakFocus, setPeakFocus] = useState("صبح زود");
  const [dailyHoursSchool, setDailyHoursSchool] = useState("4.5");
  const [dailyHoursHoliday, setDailyHoursHoliday] = useState("8.5");
  const [fixedClassNote, setFixedClassNote] = useState("کلاس زیست دوشنبه ۱۶ تا ۱۹ (آنلاین)");

  const [examProvider, setExamProvider] = useState("کانون قلم‌چی");
  const [lastTaraz, setLastTaraz] = useState("6150");
  const [confidence, setConfidence] = useState<Record<string, number>>({
    زیست‌شناسی: 78,
    شیمی: 72,
    فیزیک: 52,
    ریاضیات: 60,
  });
  const [selectedWeakTopics, setSelectedWeakTopics] = useState<string[]>([
    "الکتریسیته ساکن",
    "مثلثات",
  ]);
  const [examChallenge, setExamChallenge] = useState("کمبود وقت و نرسیدن به سوالات");

  const [selectedBooks, setSelectedBooks] = useState<string[]>([]);
  const [willingToBuyNew, setWillingToBuyNew] = useState(true);

  const [learningStyle, setLearningStyle] = useState("عملی و تست‌محور");
  const [focusMinutes, setFocusMinutes] = useState("60");
  const [screenTime, setScreenTime] = useState("بین ۱ تا ۳ ساعت");
  const [perfectionism, setPerfectionism] = useState("متوسط");
  const [medicalNotes, setMedicalNotes] = useState("");

  useEffect(() => {
    apiFetch<{ user: AuthUser }>("/auth/me")
      .then(({ user: me }) => {
        if (me.role !== "STUDENT") {
          router.replace("/");
          return;
        }
        setUser(me);
      })
      .catch(() => router.replace("/login"));

    apiFetch<{ resources: ResourceItem[] }>("/curriculum/resources?grade=12")
      .then((res) => setCatalogBooks(res.resources.slice(0, 12)))
      .catch(() => {});
  }, [router]);

  function toggleWeakTopic(topic: string) {
    setSelectedWeakTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  }

  function toggleBook(title: string) {
    setSelectedBooks((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      const answers = {
        academicBaseline: {
          schoolType,
          gpa10: Number(gpa10) || null,
          gpa11: Number(gpa11) || null,
          quota,
          konkurExperienceYears: experienceYears,
        },
        goals: {
          targetMajors: [targetMajor1, targetMajor2].filter(Boolean),
          targetUniversities: [targetUni],
          targetTaraz: Number(targetTaraz) || 7000,
          motivationLevel: motivation,
        },
        timeBudget: {
          schoolArrivalTime: schoolArrival,
          sleepTime,
          wakeTime,
          peakFocusTime: peakFocus,
          currentDailyStudyHoursSchool: Number(dailyHoursSchool) || 4,
          currentDailyStudyHoursHoliday: Number(dailyHoursHoliday) || 8,
          fixedClassesSummary: fixedClassNote,
        },
        subjectAssessment: {
          mockExamProvider: examProvider,
          lastAverageTaraz: Number(lastTaraz) || 6000,
          confidence,
          weakTopics: selectedWeakTopics,
          examMainChallenge: examChallenge,
        },
        resources: {
          existingBooks: selectedBooks.map((title) => ({ title })),
          willingToBuyNew,
        },
        habitsAndPsychology: {
          learningStyle,
          focusSessionMinutes: Number(focusMinutes) || 60,
          screenTimeHours: screenTime,
          perfectionismLevel: perfectionism,
          medicalNotes,
        },
      };

      await apiFetch("/onboarding/submit", {
        method: "POST",
        body: JSON.stringify({ answers }),
      });

      showToast("شناسنامه تشخیصی شما برای مشاور ارسال شد! روز اول زنجیره مطالعه فعال شد.");
      router.replace("/student");
    } catch (err) {
      if (err instanceof FriendlyApiError) showError(err.details, handleSubmit);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col justify-between p-4 sm:p-6 lg:p-8 bg-light-surface dark:bg-dark-surface">
      {/* Minimal Distraction-Free Top Bar */}
      <header className="w-full max-w-[820px] mx-auto flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2.5">
          <img src="/logo.png" alt="تراز‌یاب" className="w-9 h-9 object-contain" />
          <div>
            <h1 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              فرم شناخت اولیه داوطلب
            </h1>
            <p className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {user ? `سلام ${user.fullName} • پاسخ‌ها مستقیم به کارتابل مشاور ارسال می‌شود` : "تکمیل پروفایل تشخیصی"}
            </p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      {/* Main Centered Wizard Card */}
      <main className="w-full max-w-[760px] mx-auto my-6 flex flex-col gap-5">
        {/* 6-Step Progress Bar */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-label-sm">
            <span className="text-light-primary dark:text-dark-primary font-label">
              مرحله {step} از ۶: {STEPS[step - 1].title}
            </span>
            <span className="font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {Math.round((step / 6) * 100)}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-light-outline-variant dark:bg-dark-outline-variant overflow-hidden">
            <div
              className="h-full bg-electric-cyan transition-all duration-300"
              style={{ width: `${(step / 6) * 100}%` }}
            />
          </div>
          <div className="hidden md:grid grid-cols-6 gap-2 pt-1">
            {STEPS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`text-center py-1.5 px-2 rounded-sm text-label-sm border transition-colors cursor-pointer ${
                  step === s.id
                    ? "bg-light-primary-container dark:bg-dark-primary-container border-electric-cyan text-light-on-primary-container dark:text-dark-on-primary-container"
                    : step > s.id
                    ? "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary"
                    : "border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant"
                }`}
              >
                {s.id}. {s.title}
              </button>
            ))}
          </div>
        </div>

        {/* Active Step Content Card */}
        <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 sm:p-7 flex flex-col gap-5">
          {step === 1 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-md">محور ۱: سوابق تحصیلی و نوع مدرسه</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">نوع مدرسه</span>
                  <select
                    value={schoolType}
                    onChange={(e) => setSchoolType(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-base lg:text-body-md"
                  >
                    <option>استعدادهای درخشان (سمپاد)</option>
                    <option>نمونه دولتی</option>
                    <option>غیردولتی خاص</option>
                    <option>دولتی عادی</option>
                    <option>شاهد / هیئت امنایی</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">سهمیه کنکور</span>
                  <select
                    value={quota}
                    onChange={(e) => setQuota(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-base lg:text-body-md"
                  >
                    <option>منطقه ۱</option>
                    <option>منطقه ۲</option>
                    <option>منطقه ۳</option>
                    <option>سهمیه ۵ درصد ایثارگران</option>
                    <option>سهمیه ۲۵ درصد ایثارگران</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">معدل کتبی نهایی دهم</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={gpa10}
                    onChange={(e) => setGpa10(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">معدل کتبی نهایی یازدهم</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={gpa11}
                    onChange={(e) => setGpa11(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">سابقه مطالعه کنکوری</span>
                <select
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-base lg:text-body-md"
                >
                  <option>اولین سال جدی کنکور</option>
                  <option>سال گذشته تا حدی مطالعه داشتم</option>
                  <option>فارغ‌التحصیل (سال دوم کنکور)</option>
                  <option>پشت‌کنکوری با سابقه چند سال</option>
                </select>
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-md">محور ۲: هدف‌گذاری دانشگاهی و انگیزه</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">رشته اولویت اول</span>
                  <input
                    type="text"
                    value={targetMajor1}
                    onChange={(e) => setTargetMajor1(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">رشته اولویت دوم</span>
                  <input
                    type="text"
                    value={targetMajor2}
                    onChange={(e) => setTargetMajor2(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">دانشگاه هدف</span>
                  <select
                    value={targetUni}
                    onChange={(e) => setTargetUni(e.target.value)}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    <option>دانشگاه‌های برتر پایتخت (تهران، شریف، بهشتی)</option>
                    <option>دانشگاه مرکز استان</option>
                    <option>هر دانشگاه دولتی روزانه</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">تراز هدف نهایی</span>
                  <input
                    type="number"
                    dir="ltr"
                    value={targetTaraz}
                    onChange={(e) => setTargetTaraz(Number(e.target.value))}
                    className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left"
                  />
                </label>
              </div>
              <div className="flex flex-col gap-2 pt-2">
                <div className="flex justify-between text-label-sm">
                  <span>میزان تعهد و انگیزه فعلی شما</span>
                  <span className="font-mono text-electric-cyan">{motivation} / 10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={motivation}
                  onChange={(e) => setMotivation(Number(e.target.value))}
                  className="w-full taraz-slider bg-light-outline-variant dark:bg-dark-outline-variant"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-md">محور ۳: ماتریس بودجه زمانی و کلاس‌ها</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">ساعت بازگشت از مدرسه</span>
                  <input type="text" dir="ltr" value={schoolArrival} onChange={(e) => setSchoolArrival(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">ساعت بیداری صبح</span>
                  <input type="text" dir="ltr" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">ساعت خواب شب</span>
                  <input type="text" dir="ltr" value={sleepTime} onChange={(e) => setSleepTime(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono" />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">مطالعه فعلی روز مدرسه (ساعت)</span>
                  <input type="text" dir="ltr" value={dailyHoursSchool} onChange={(e) => setDailyHoursSchool(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">مطالعه روز تعطیل (ساعت)</span>
                  <input type="text" dir="ltr" value={dailyHoursHoliday} onChange={(e) => setDailyHoursHoliday(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">بازه اوج تمرکز ذهنی</span>
                  <select value={peakFocus} onChange={(e) => setPeakFocus(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                    <option>صبح زود</option>
                    <option>ظهر و بعدازظهر</option>
                    <option>شب و نیمه‌شب</option>
                  </select>
                </label>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">فهرست کلاس‌های حضوری یا آنلاین هفتگی</span>
                <textarea rows={2} value={fixedClassNote} onChange={(e) => setFixedClassNote(e.target.value)} className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant" />
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="flex flex-col gap-5">
              <h2 className="font-headline text-headline-md">محور ۴: خودارزیابی دروس و تراز آزمون‌ها</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">آزمون آزمایشی فعال</span>
                  <select value={examProvider} onChange={(e) => setExamProvider(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                    <option>کانون قلم‌چی</option>
                    <option>موسسه ماز</option>
                    <option>گزینه دو</option>
                    <option>گاج</option>
                    <option>سنجش</option>
                    <option>هنوز ثبت‌نام نکرده‌ام</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">میانگین تراز اخیر</span>
                  <input type="number" dir="ltr" value={lastTaraz} onChange={(e) => setLastTaraz(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-left" />
                </label>
              </div>

              {/* Stitch Confidence Sliders */}
              <div className="flex flex-col gap-3">
                <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  میزان تسلط و اطمینان در دروس تخصصی
                </span>
                {Object.entries(confidence).map(([subj, val]) => (
                  <div key={subj} className="flex flex-col gap-1">
                    <div className="flex justify-between text-label-sm">
                      <span>{subj}</span>
                      <span className="font-mono text-light-primary dark:text-dark-primary">{val}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) => setConfidence({ ...confidence, [subj]: Number(e.target.value) })}
                      className="w-full taraz-slider bg-light-outline-variant dark:bg-dark-outline-variant"
                    />
                  </div>
                ))}
              </div>

              {/* Challenging Topics Chips (Exact Stitch Screen 2) */}
              <div className="flex flex-col gap-2">
                <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  مباحث چالشی و نقاط ضعف فعلی (انتخاب چندگانه)
                </span>
                <div className="flex flex-wrap gap-2">
                  {CHALLENGING_TOPICS.map((topic) => {
                    const active = selectedWeakTopics.includes(topic);
                    return (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => toggleWeakTopic(topic)}
                        className={`px-3 py-1.5 rounded-full text-label-sm border transition-colors cursor-pointer ${
                          active
                            ? "bg-light-primary-container dark:bg-dark-primary-container border-electric-cyan text-light-on-primary-container dark:text-dark-on-primary-container"
                            : "bg-light-surface dark:bg-dark-surface border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        }`}
                      >
                        {topic}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">چالش اصلی سر جلسه آزمون</span>
                <select value={examChallenge} onChange={(e) => setExamChallenge(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                  <option>کمبود وقت و نرسیدن به سوالات</option>
                  <option>تعداد غلط‌های زیاد و نمره منفی</option>
                  <option>استرس و اضطراب جلسه</option>
                  <option>بی‌دقتی در محاسبات</option>
                </select>
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-md">محور ۵: ممیزی کتاب‌ها و منابع کمک‌آموزشی</h2>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                کتاب‌هایی که در حال حاضر در منزل دارید را از بانک رسمی منابع انتخاب کنید تا مشاور برنامه را دقیقاً منطبق با آن‌ها تنظیم کند:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                {catalogBooks.map((book) => {
                  const chosen = selectedBooks.includes(book.title);
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => toggleBook(book.title)}
                      className={`p-3 rounded-md border text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        chosen
                          ? "border-electric-cyan bg-light-primary-container/50 dark:bg-dark-primary-container/50"
                          : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-label-sm font-label truncate">{book.title}</div>
                        <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {book.publisher} • {book.subject}
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-sm border flex items-center justify-center shrink-0 ${
                          chosen
                            ? "bg-electric-cyan border-electric-cyan text-on-electric-cyan"
                            : "border-light-outline dark:border-dark-outline"
                        }`}
                      >
                        {chosen && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
              <label className="inline-flex items-center gap-2.5 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={willingToBuyNew}
                  onChange={(e) => setWillingToBuyNew(e.target.checked)}
                  className="w-4 h-4 accent-electric-cyan"
                />
                <span className="text-body-sm">در صورت صلاحدید مشاور، امکان تهیه کتاب تست تکمیلی دارم</span>
              </label>
            </div>
          )}

          {step === 6 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-md">محور ۶: عادات مطالعه، تمرکز و روانشناسی</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">سبک اصلی یادگیری</span>
                  <select value={learningStyle} onChange={(e) => setLearningStyle(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                    <option>عملی و تست‌محور</option>
                    <option>مطالعه درسنامه و کتاب</option>
                    <option>تدریس استاد و ویدیوی آموزشی</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">حداکثر زمان تمرکز مداوم (دقیقه)</span>
                  <select value={focusMinutes} onChange={(e) => setFocusMinutes(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                    <option value="35">۳۰ تا ۴۰ دقیقه</option>
                    <option value="60">حدود ۶۰ دقیقه</option>
                    <option value="90">حدود ۹۰ دقیقه</option>
                    <option value="110">بالای ۱۰۰ دقیقه</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">استفاده روزانه از گوشی (Screen Time)</span>
                  <select value={screenTime} onChange={(e) => setScreenTime(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                    <option>کمتر از ۱ ساعت</option>
                    <option>بین ۱ تا ۳ ساعت</option>
                    <option>بین ۳ تا ۵ ساعت</option>
                    <option>بالای ۵ ساعت</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">واکنش به عقب‌ماندگی از برنامه</span>
                  <select value={perfectionism} onChange={(e) => setPerfectionism(e.target.value)} className="min-h-[44px] px-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                    <option>کمال‌گرا (کل روز را رها می‌کنم)</option>
                    <option>متوسط (ناراحت می‌شوم ولی ادامه می‌دهم)</option>
                    <option>منعطف (پارت جبرانی می‌گذارم)</option>
                  </select>
                </label>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">نکات خاص یا محرمانه برای مشاور (اختیاری)</span>
                <textarea rows={2} value={medicalNotes} onChange={(e) => setMedicalNotes(e.target.value)} placeholder="مثلاً میگرن، برنامه مسافرت، یا نکته انگیزشی..." className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant" />
              </label>
            </div>
          )}

          {/* Sticky Responsive Step Footer */}
          <div className="pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-2 gap-3 sm:flex sm:justify-between">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="min-h-[44px] px-5 rounded border border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center gap-1.5 font-label text-label-lg disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              مرحله قبل
            </button>

            {step < 6 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(6, s + 1))}
                className="min-h-[44px] px-6 rounded bg-electric-cyan text-on-electric-cyan hover:bg-cyan-glow inline-flex items-center justify-center gap-1.5 font-label text-label-lg cursor-pointer"
              >
                مرحله بعد
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="min-h-[44px] px-6 rounded bg-electric-cyan text-on-electric-cyan hover:bg-cyan-glow inline-flex items-center justify-center gap-2 font-label text-label-lg cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {submitting ? "در حال ثبت..." : "تکمیل و ورود به پنل"}
              </button>
            )}
          </div>
        </article>
      </main>

      <footer className="text-center text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        اطلاعات شما به صورت محرمانه در پرونده مشاور اختصاصی‌تان ذخیره می‌شود.
      </footer>
    </div>
  );
}
