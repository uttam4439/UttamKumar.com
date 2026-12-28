import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  Info,
  Link2,
  Loader2,
  Lock,
  Mail,
  RotateCcw,
  Shield,
  ShieldCheck,
  SkipForward,
  Wallet,
} from 'lucide-react';
import {
  CAREER_GUARD_STAGES,
  getVisibleQuestions,
  shouldAskEmailDomainQuestion,
  shouldAskSensitiveInfoTiming,
  type CareerGuardStageIcon,
} from '../data/careerGuardQuestions';
import seoRoutes from '../data/seoRoutes.json';
import { buildStaticPageSeoData } from '../utils/seoMetadata';
import { usePageSeo } from '../hooks/usePageSeo';
import { runCareerGuardVerification } from '../services/careerGuardService';
import type { CareerGuardAnswers, CareerGuardAssessmentReport } from '../types/careerGuard';
import { validateExternalUrlSyntax } from '../utils/careerGuardUrl';
import { isValidHttpUrl } from '../utils/jobValidation';
import { CareerGuardResults } from '../components/CareerGuardResults';

type ViewStage = 'intro' | 'questionnaire' | 'results';

const DRAFT_STORAGE_KEY = 'of_careerguard_draft';
const URL_STEP_ID = '__url__';

const INITIAL_ANSWERS: CareerGuardAnswers = {
  submittedUrl: '',
  officialWebsiteUrl: '',
  requestedDocuments: [],
};

function SectionIcon({ name, className = 'h-4 w-4' }: { name: CareerGuardStageIcon; className?: string }) {
  switch (name) {
    case 'building':
      return <Building2 className={className} aria-hidden="true" />;
    case 'mail':
      return <Mail className={className} aria-hidden="true" />;
    case 'briefcase':
      return <Briefcase className={className} aria-hidden="true" />;
    case 'wallet':
      return <Wallet className={className} aria-hidden="true" />;
    case 'link':
      return <Link2 className={className} aria-hidden="true" />;
    case 'shield':
    default:
      return <Shield className={className} aria-hidden="true" />;
  }
}

function loadDraftAnswers(): CareerGuardAnswers | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CareerGuardAnswers>;
    return {
      ...INITIAL_ANSWERS,
      ...parsed,
      requestedDocuments: Array.isArray(parsed.requestedDocuments) ? parsed.requestedDocuments : [],
    };
  } catch {
    return null;
  }
}

export function CareerGuard() {
  const [searchParams] = useSearchParams();
  const preloadedUrlRaw = (searchParams.get('url') || '').trim();
  const preloadedUrl = isValidHttpUrl(preloadedUrlRaw) ? preloadedUrlRaw : '';

  usePageSeo(
    buildStaticPageSeoData({
      path: '/career-guard',
      name: 'CareerGuard (Beta)',
      title: seoRoutes.careerGuard.title,
      description: seoRoutes.careerGuard.description,
      robots: preloadedUrl ? 'noindex, follow' : 'index, follow',
    }),
  );

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  const [stage, setStage] = useState<ViewStage>('intro');
  const [answers, setAnswers] = useState<CareerGuardAnswers>(() => {
    if (preloadedUrl) {
      return { ...INITIAL_ANSWERS, submittedUrl: preloadedUrl };
    }
    return loadDraftAnswers() ?? INITIAL_ANSWERS;
  });
  const [currentStepId, setCurrentStepId] = useState<string>('q1');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [officialUrlError, setOfficialUrlError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyStageIdx, setVerifyStageIdx] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const [report, setReport] = useState<CareerGuardAssessmentReport | null>(null);

  const visibleQuestions = useMemo(() => getVisibleQuestions(answers), [answers]);
  const isUrlStep = currentStepId === URL_STEP_ID;

  const activeQuestionIndex = useMemo(() => {
    if (isUrlStep) return visibleQuestions.length;
    const found = visibleQuestions.findIndex((q) => q.id === currentStepId);
    return found >= 0 ? found : 0;
  }, [isUrlStep, visibleQuestions, currentStepId]);

  const currentQuestion = !isUrlStep ? visibleQuestions[activeQuestionIndex] ?? visibleQuestions[0] : null;
  const activeStageNumber = isUrlStep ? CAREER_GUARD_STAGES.length : currentQuestion?.stageNumber ?? 1;
  const totalPrompts = visibleQuestions.length + 1;
  const currentPromptNumber = activeQuestionIndex + 1;
  const progressPercent = Math.round((currentPromptNumber / totalPrompts) * 100);

  // Persist non-sensitive progress temporarily in sessionStorage while inside assessment
  useEffect(() => {
    if (stage !== 'questionnaire') return;
    try {
      const safeDraft = { ...answers };
      delete safeDraft.additionalDetails; // Keep optional free-text strictly in memory
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(safeDraft));
    } catch {
      // Ignore storage errors cleanly
    }
  }, [answers, stage]);

  const handleStartFresh = () => {
    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setAnswers(
      preloadedUrl
        ? { ...INITIAL_ANSWERS, submittedUrl: preloadedUrl }
        : INITIAL_ANSWERS,
    );
    setCurrentStepId('q1');
    setUrlError(null);
    setOfficialUrlError(null);
    setNotesOpen(false);
    setReport(null);
    setStage('questionnaire');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSingle = (field: keyof CareerGuardAnswers, value: string) => {
    setAnswers((prev) => {
      const next: CareerGuardAnswers = { ...prev, [field]: value };
      // Clear stale conditional answers if parent choice changed cleanly
      if (!shouldAskEmailDomainQuestion(next)) {
        delete next.emailDomainMatchesOfficial;
      }
      if (field === 'paymentRequested' && value === 'No payment requested') {
        delete next.trainingFeeRequestedBy;
        delete next.guaranteedJobAfterPaidTraining;
        delete next.paymentViaPersonalAccount;
      } else if (field === 'paymentRequested' && value !== 'Training fee') {
        delete next.trainingFeeRequestedBy;
      }
      if (field === 'recruitmentProcess' && value !== 'Selection through a Google Form') {
        delete next.googleFormOnOfficialSite;
      }
      return next;
    });
  };

  const handleToggleMulti = (option: string) => {
    setAnswers((prev) => {
      const existing = prev.requestedDocuments ?? [];
      const nextDocs = existing.includes(option)
        ? existing.filter((item) => item !== option)
        : [...existing, option];
      const next: CareerGuardAnswers = { ...prev, requestedDocuments: nextDocs };
      if (!shouldAskSensitiveInfoTiming(next)) {
        delete next.sensitiveInfoBeforeVerification;
      }
      return next;
    });
  };

  const handleContinue = () => {
    const nextList = getVisibleQuestions(answers);
    const idx = nextList.findIndex((q) => q.id === (currentQuestion?.id ?? currentStepId));
    if (idx >= 0 && idx + 1 < nextList.length) {
      setCurrentStepId(nextList[idx + 1].id);
    } else {
      setCurrentStepId(URL_STEP_ID);
    }
  };

  const handleSkip = () => {
    if (!currentQuestion) return;
    const clearedAnswers: CareerGuardAnswers = {
      ...answers,
      [currentQuestion.field]: currentQuestion.inputType === 'multi' ? [] : undefined,
    };
    setAnswers(clearedAnswers);
    const nextList = getVisibleQuestions(clearedAnswers);
    const idx = nextList.findIndex((q) => q.id === currentQuestion.id);
    if (idx >= 0 && idx + 1 < nextList.length) {
      setCurrentStepId(nextList[idx + 1].id);
    } else {
      setCurrentStepId(URL_STEP_ID);
    }
  };

  const handleBack = () => {
    setUrlError(null);
    setOfficialUrlError(null);
    if (isUrlStep) {
      const lastQ = visibleQuestions[visibleQuestions.length - 1];
      setCurrentStepId(lastQ ? lastQ.id : 'q1');
      return;
    }
    if (activeQuestionIndex <= 0) {
      setStage('intro');
      return;
    }
    setCurrentStepId(visibleQuestions[activeQuestionIndex - 1].id);
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying) return;

    const primaryCheck = validateExternalUrlSyntax(answers.submittedUrl);
    if (!primaryCheck.valid) {
      setUrlError(primaryCheck.error || 'Please enter a valid HTTP or HTTPS URL.');
      return;
    }
    setUrlError(null);

    if (answers.officialWebsiteUrl && answers.officialWebsiteUrl.trim()) {
      const officialCheck = validateExternalUrlSyntax(answers.officialWebsiteUrl);
      if (!officialCheck.valid) {
        setOfficialUrlError(
          officialCheck.error || 'Enter a valid official company website URL or leave blank.'
        );
        return;
      }
    }
    setOfficialUrlError(null);

    setIsVerifying(true);
    setVerifyStageIdx(0);
    const stageInterval = window.setInterval(() => {
      setVerifyStageIdx((prev) => (prev < 4 ? prev + 1 : prev));
    }, 650);
    try {
      const assessmentReport = await runCareerGuardVerification(answers);
      setVerifyStageIdx(5);
      setReport(assessmentReport);
      try {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore
      }
      setStage('results');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      window.clearInterval(stageInterval);
      setIsVerifying(false);
    }
  };

  const activeWarning = currentQuestion?.getWarning?.(answers) ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 text-[#292D29]">
      {/* Compact Header during active Questionnaire / Results */}
      {stage !== 'intro' && (
        <div className="mx-auto max-w-5xl border-b border-[#C9D0B6] pb-3.5 sm:pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#567254]" aria-hidden="true" />
            <span className="font-mono text-xs font-bold text-[#344B38] truncate">
              CareerGuard · Guided Job Scam &amp; Link Check
            </span>
            <span className="shrink-0 rounded-xs border border-[#A9B99B] bg-[#EEF1DF] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#344B38] leading-none">
              Beta
            </span>
          </div>

          <span className="font-mono text-[11px] text-[#585E53] shrink-0">
            Free to use. No account required.
          </span>
        </div>
      )}

      {/* 1. INTRODUCTION SCREEN — Direct, Big & Centered */}
      {stage === 'intro' && (
        <div className="pt-2 sm:pt-4 space-y-10 sm:space-y-14">
          {/* Centered Hero Intro */}
          <div className="mx-auto max-w-4xl text-center flex flex-col items-center">
            <div className="inline-flex items-center gap-2 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-3 py-1 shadow-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
              <span className="font-mono text-[11px] font-semibold text-[#567254]">
                CareerGuard
              </span>
              <span className="rounded-xs border border-[#A9B99B] bg-[#EEF1DF] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#344B38] leading-none">
                Beta
              </span>
            </div>

            <p className="mt-4 sm:mt-5 font-display text-lg sm:text-2xl md:text-[28px] font-bold tracking-tight text-[#567254] leading-snug">
              Guided Job Scam &amp; Link Check
            </p>

            <h1 className="mt-2 sm:mt-3 font-display text-[clamp(2.35rem,8vw,5.25rem)] font-bold tracking-[-0.03em] text-[#344B38] leading-[1.03] text-balance">
              Check Before You Trust.
            </h1>

            <p className="mx-auto mt-4 sm:mt-5 max-w-[54ch] text-sm sm:text-base md:text-[17px] leading-[1.6] text-[#292D29] text-pretty">
              Not every job offer is genuine. Evaluate recruitment messages, identify suspicious payment requests and verify application links before sharing your information.
            </p>

            <div className="mt-7 sm:mt-8 flex flex-col items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleStartFresh}
                className="btn-sage-primary inline-flex min-h-[48px] sm:min-h-[52px] w-full sm:w-auto items-center justify-center gap-2.5 rounded-sm px-8 py-3 font-mono text-xs sm:text-sm font-bold cursor-pointer"
              >
                <span>Start Security Check</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <span className="font-mono text-[11px] sm:text-xs text-[#585E53]">
                Free to use. No account required.
              </span>
              {preloadedUrl && (
                <p className="max-w-full truncate rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-1 font-mono text-[11px] text-[#344B38]">
                  Link pre-loaded for inspection: {preloadedUrl}
                </p>
              )}
            </div>
          </div>

          {/* Balanced 3-Stage Assessment Journey */}
          <div className="mx-auto max-w-5xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#C9D0B6] pb-2.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#344B38]">
                How the Security Check Works
              </span>
              <span className="font-mono text-[11px] text-[#585E53]">Quick Check · Beta</span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-3">
              <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5 shadow-xs flex items-start gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#A9B99B] bg-[#E5E8CE] font-mono text-xs font-bold text-[#344B38]">
                  01
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#344B38]">
                    <Mail className="h-3.5 w-3.5 text-[#567254] shrink-0" aria-hidden="true" />
                    <span>Recruiter &amp; Context</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#585E53] leading-relaxed">
                    Review where the offer arrived, sender email domains, and interview steps.
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5 shadow-xs flex items-start gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#A9B99B] bg-[#E5E8CE] font-mono text-xs font-bold text-[#344B38]">
                  02
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#344B38]">
                    <Wallet className="h-3.5 w-3.5 text-[#567254] shrink-0" aria-hidden="true" />
                    <span>Fees &amp; Document Screening</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#585E53] leading-relaxed">
                    Flag registration deposits, personal UPI requests, and premature ID/OTP demands.
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5 shadow-xs flex items-start gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#A9B99B] bg-[#E5E8CE] font-mono text-xs font-bold text-[#344B38]">
                  03
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#344B38]">
                    <Link2 className="h-3.5 w-3.5 text-[#567254] shrink-0" aria-hidden="true" />
                    <span>Domain &amp; URL Inspection</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#585E53] leading-relaxed">
                    Compare against Opportunity Finder&rsquo;s 743 verified company portals and detect lookalikes.
                  </p>
                </div>
              </div>
            </div>

            {/* Privacy Standard & Honest Disclaimer */}
            <div className="mt-4 sm:mt-5 grid grid-cols-1 gap-3.5 sm:gap-4 sm:grid-cols-2">
              <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5 flex items-start gap-3 shadow-xs">
                <Lock className="h-4 w-4 text-[#567254] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs text-[#585E53] leading-relaxed">
                  <strong className="font-mono text-[#344B38] block mb-1">
                    Privacy Notice
                  </strong>
                  Your assessment should not require passwords, OTPs, bank details or unnecessary personal information.
                </div>
              </div>

              <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5 flex items-start gap-3 shadow-xs">
                <Info className="h-4 w-4 text-[#2F5F6D] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs text-[#585E53] leading-relaxed">
                  <strong className="font-mono text-[#344B38] block mb-1">
                    Risk Assessment Disclaimer (Beta)
                  </strong>
                  CareerGuard is currently in Beta and provides transparent risk assessments based on your inputs and available technical signals, not guaranteed fraud detection.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. GUIDED QUESTIONNAIRE & URL VERIFICATION STAGE */}
      {stage === 'questionnaire' && (
        <div className="mx-auto max-w-5xl mt-6 sm:mt-8 space-y-5 sm:space-y-6">
          {/* Balanced 4-Stage Assessment Progress Indicator */}
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-3.5 sm:p-4 shadow-xs">
            {/* Desktop 4-Stage Stepper */}
            <div className="hidden lg:grid lg:grid-cols-4 gap-1.5 mb-3">
              {CAREER_GUARD_STAGES.map((st) => {
                const isCompleted = st.stepNumber < activeStageNumber;
                const isCurrent = st.stepNumber === activeStageNumber;
                return (
                  <div
                    key={st.stepNumber}
                    className={`flex min-h-[36px] items-center gap-1.5 rounded-sm border px-2.5 py-1.5 font-mono text-[10.5px] xl:text-[11px] leading-tight transition-colors ${
                      isCurrent
                        ? 'border-[#344B38] bg-[#344B38] text-[#F7F7EF] font-bold'
                        : isCompleted
                        ? 'border-[#9EC4A2] bg-[#E3EFE4] text-[#2F6B3F] font-semibold'
                        : 'border-[#DDE2CB] bg-[#EEF1DF]/70 text-[#585E53]'
                    }`}
                  >
                    <span className="shrink-0">
                      {isCompleted ? (
                        <Check className="h-3.5 w-3.5 text-[#2F6B3F]" aria-hidden="true" />
                      ) : (
                        <span>0{st.stepNumber}</span>
                      )}
                    </span>
                    <span className="min-w-0">{st.title}</span>
                  </div>
                );
              })}
            </div>

            {/* Responsive Stage & Step Counter */}
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] sm:text-xs">
                <span className="font-bold text-[#567254]">
                  Stage {activeStageNumber} of {CAREER_GUARD_STAGES.length}
                  <span className="hidden lg:inline text-[#344B38]">
                    : {CAREER_GUARD_STAGES[activeStageNumber - 1]?.title}
                  </span>
                </span>
                <span className="text-[#585E53] shrink-0 sm:hidden">
                  Step {currentPromptNumber} of {totalPrompts}
                </span>
              </div>

              {/* Mobile / Tablet dedicated full stage heading (no squished inline wrap) */}
              <p className="lg:hidden font-display text-sm sm:text-[15px] font-bold text-[#344B38] leading-snug">
                {CAREER_GUARD_STAGES[activeStageNumber - 1]?.title}
              </p>

              <span className="hidden sm:inline font-mono text-xs text-[#585E53] shrink-0">
                Step {currentPromptNumber} of {totalPrompts}
              </span>
            </div>

            {/* Compact Mobile / Tablet 4-Stage Visual Segments */}
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 lg:hidden" aria-hidden="true">
              {CAREER_GUARD_STAGES.map((st) => {
                const isCompleted = st.stepNumber < activeStageNumber;
                const isCurrent = st.stepNumber === activeStageNumber;
                return (
                  <div
                    key={st.stepNumber}
                    className={`flex h-6 items-center justify-center rounded-xs border font-mono text-[10px] font-bold ${
                      isCurrent
                        ? 'border-[#344B38] bg-[#344B38] text-[#F7F7EF]'
                        : isCompleted
                        ? 'border-[#9EC4A2] bg-[#E3EFE4] text-[#2F6B3F]'
                        : 'border-[#DDE2CB] bg-[#EEF1DF]/80 text-[#777D72]'
                    }`}
                  >
                    0{st.stepNumber}
                  </div>
                );
              })}
            </div>

            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Assessment progress"
              className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE1C4]"
            >
              <div
                className="h-full bg-[#344B38] transition-all duration-200 motion-reduce:transition-none"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:gap-8 lg:grid-cols-12 lg:items-start">
            {/* Primary Assessment Area (8 cols) */}
            <div className="lg:col-span-8 min-w-0">
              {!isUrlStep && currentQuestion ? (
                <div
                  key={currentQuestion.id}
                  className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-7 shadow-xs transition-opacity duration-150 motion-reduce:transition-none"
                >
                  {/* 1. Small section identifier */}
                  <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#567254]">
                    <SectionIcon name={currentQuestion.sectionIcon} className="h-3.5 w-3.5 shrink-0" />
                    <span>{currentQuestion.sectionLabel}</span>
                  </div>

                  {/* 2. Main question heading */}
                  <h1 className="mt-2.5 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#344B38] leading-snug">
                    {currentQuestion.prompt}
                  </h1>

                  {/* 3. Short explanation */}
                  {currentQuestion.helperText && (
                    <p className="mt-2 text-xs sm:text-sm text-[#585E53] leading-relaxed max-w-[60ch]">
                      {currentQuestion.helperText}
                    </p>
                  )}

                  {currentQuestion.privacyWarning && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-sm border border-[#D6B265] bg-[#FBF5E6] p-3.5 text-xs text-[#5B441C]">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[#8A5A14] mt-0.5" aria-hidden="true" />
                      <span>{currentQuestion.privacyWarning}</span>
                    </div>
                  )}

                  {/* 4. Balanced Question Option Grids */}
                  {currentQuestion.inputType === 'single' && currentQuestion.options && (
                    <div
                      role="radiogroup"
                      aria-label={currentQuestion.prompt}
                      className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 items-stretch"
                    >
                      {currentQuestion.options.map((opt, idx) => {
                        const selected = answers[currentQuestion.field] === opt;
                        const spanFull =
                          currentQuestion.options!.length % 2 === 1 &&
                          idx === currentQuestion.options!.length - 1;
                        return (
                          <button
                            key={opt}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => handleSelectSingle(currentQuestion.field, opt)}
                            className={`flex min-h-[52px] h-full w-full items-center justify-between gap-3 rounded-sm border px-4 py-3 text-left text-xs sm:text-sm transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#344B38] cursor-pointer ${
                              spanFull ? 'sm:col-span-2' : ''
                            } ${
                              selected
                                ? 'border-[#344B38] bg-[#E5E8CE] text-[#344B38] font-semibold'
                                : 'border-[#C9D0B6] bg-[#EEF1DF]/60 text-[#292D29] hover:border-[#789575] hover:bg-[#EEF1DF]'
                            }`}
                          >
                            <span className="leading-snug break-words min-w-0">{opt}</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                selected
                                  ? 'border-[#344B38] bg-[#344B38] text-[#F7F7EF]'
                                  : 'border-[#A9B99B]'
                              }`}
                            >
                              {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentQuestion.inputType === 'multi' && currentQuestion.options && (
                    <div
                      role="group"
                      aria-label={currentQuestion.prompt}
                      className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 items-stretch"
                    >
                      {currentQuestion.options.map((opt, idx) => {
                        const selected = (answers.requestedDocuments ?? []).includes(opt);
                        const spanFull =
                          currentQuestion.options!.length % 2 === 1 &&
                          idx === currentQuestion.options!.length - 1;
                        return (
                          <button
                            key={opt}
                            type="button"
                            role="checkbox"
                            aria-checked={selected}
                            onClick={() => handleToggleMulti(opt)}
                            className={`flex min-h-[52px] h-full w-full items-center justify-between gap-3 rounded-sm border px-4 py-3 text-left text-xs sm:text-sm transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#344B38] cursor-pointer ${
                              spanFull ? 'sm:col-span-2' : ''
                            } ${
                              selected
                                ? 'border-[#344B38] bg-[#E5E8CE] text-[#344B38] font-semibold'
                                : 'border-[#C9D0B6] bg-[#EEF1DF]/60 text-[#292D29] hover:border-[#789575] hover:bg-[#EEF1DF]'
                            }`}
                          >
                            <span className="leading-snug break-words min-w-0">{opt}</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-xs border ${
                                selected
                                  ? 'border-[#344B38] bg-[#344B38] text-[#F7F7EF]'
                                  : 'border-[#A9B99B]'
                              }`}
                            >
                              {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentQuestion.inputType === 'text' && (
                    <div className="mt-6">
                      <label htmlFor="cg-company-input" className="sr-only">
                        {currentQuestion.prompt}
                      </label>
                      <input
                        id="cg-company-input"
                        type="text"
                        maxLength={120}
                        value={(answers[currentQuestion.field] as string) || ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [currentQuestion.field]: e.target.value }))
                        }
                        placeholder={currentQuestion.placeholder}
                        className="h-11 w-full rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/60 px-3.5 font-mono text-xs sm:text-sm text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none"
                      />
                    </div>
                  )}

                  {currentQuestion.inputType === 'textarea' && (
                    <div className="mt-5">
                      <label htmlFor="cg-details-input" className="sr-only">
                        {currentQuestion.prompt}
                      </label>
                      <textarea
                        id="cg-details-input"
                        rows={4}
                        maxLength={1200}
                        value={answers.additionalDetails || ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, additionalDetails: e.target.value }))
                        }
                        placeholder={currentQuestion.placeholder}
                        className="w-full rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/60 p-3.5 font-mono text-xs sm:text-sm text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none"
                      />
                    </div>
                  )}

                  {/* Suspicious Selection Warning */}
                  {activeWarning && (
                    <div
                      role="status"
                      className={`mt-5 flex items-start gap-3 rounded-sm border p-3.5 text-xs leading-relaxed ${
                        activeWarning.severity === 'critical'
                          ? 'border-[#E2A29C] bg-[#FCEAE8] text-[#99342C]'
                          : activeWarning.severity === 'warning'
                          ? 'border-[#D6B265] bg-[#FBF5E6] text-[#8A5A14]'
                          : 'border-[#9EC3CE] bg-[#E6F1F4] text-[#2F5F6D]'
                      }`}
                    >
                      {activeWarning.severity === 'info' ? (
                        <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#2F5F6D]" aria-hidden="true" />
                      ) : (
                        <AlertTriangle
                          className={`h-4 w-4 shrink-0 mt-0.5 ${
                            activeWarning.severity === 'critical'
                              ? 'text-[#99342C]'
                              : 'text-[#8A5A14]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <div className="space-y-0.5">
                        <span className="block font-mono text-[10px] font-bold uppercase tracking-wider">
                          {activeWarning.severity === 'critical'
                            ? 'Critical Risk Indicator'
                            : activeWarning.severity === 'warning'
                            ? 'Verification Required'
                            : 'Context Note'}
                        </span>
                        <p>{activeWarning.message}</p>
                      </div>
                    </div>
                  )}

                  {/* 5. Back & Continue Navigation */}
                  <div className="mt-7 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 border-t border-[#DDE2CB] pt-5">
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                      <button
                        type="button"
                        onClick={handleBack}
                        className="inline-flex min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 items-center justify-center gap-1.5 rounded-sm border border-[#A9B99B] bg-[#EEF1DF] px-4 py-2 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Back</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSkip}
                        className="inline-flex min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 items-center justify-center gap-1.5 rounded-sm border border-[#DDE2CB] sm:border-transparent px-3 py-2 font-mono text-xs text-[#585E53] hover:text-[#344B38] cursor-pointer"
                      >
                        <SkipForward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Skip</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleContinue}
                      className="btn-sage-primary inline-flex min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-sm px-6 py-2.5 font-mono text-xs font-bold cursor-pointer"
                    >
                      <span>Continue</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                /* FINAL URL VERIFICATION SCREEN */
                <form
                  onSubmit={handleVerifySubmit}
                  noValidate
                  className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-7 shadow-xs"
                >
                  <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#567254]">
                    <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Final Step • URL Verification</span>
                  </div>

                  <h1 className="mt-2.5 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#344B38]">
                    Let&rsquo;s Verify the Source.
                  </h1>

                  <p className="mt-2 text-xs sm:text-sm text-[#585E53] leading-relaxed max-w-[60ch]">
                    Add the job application or recruitment link. We&rsquo;ll examine its domain and available security information.
                  </p>

                  <div className="mt-6 space-y-5 min-w-0">
                    <div className="min-w-0">
                      <label htmlFor="cg-opportunity-url" className="block font-mono text-xs font-bold text-[#344B38] uppercase mb-1.5">
                        Job or Internship URL <span className="text-[#567254]">*</span>
                      </label>
                      <input
                        id="cg-opportunity-url"
                        type="url"
                        required
                        value={answers.submittedUrl}
                        onChange={(e) => {
                          setAnswers((prev) => ({ ...prev, submittedUrl: e.target.value }));
                          if (urlError) setUrlError(null);
                        }}
                        placeholder="https://company.com/careers/role"
                        className={`h-11 w-full min-w-0 rounded-sm border ${
                          urlError ? 'border-[#99342C]' : 'border-[#C9D0B6]'
                        } bg-[#EEF1DF]/60 px-3.5 font-mono text-xs sm:text-sm text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none`}
                      />
                      {urlError && (
                        <p role="alert" className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-[#99342C]">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{urlError}</span>
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                      <div className="min-w-0">
                        <label htmlFor="cg-job-title-input" className="block font-mono text-xs font-bold text-[#344B38] uppercase mb-1.5">
                          Expected Job Title <span className="text-[#585E53] font-normal">(Optional)</span>
                        </label>
                        <input
                          id="cg-job-title-input"
                          type="text"
                          maxLength={160}
                          value={answers.jobTitle || ''}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, jobTitle: e.target.value }))
                          }
                          placeholder="e.g. Software Engineer"
                          className="h-11 w-full min-w-0 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/60 px-3.5 font-mono text-xs sm:text-sm text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none"
                        />
                      </div>

                      <div className="min-w-0">
                        <label htmlFor="cg-official-url" className="block font-mono text-xs font-bold text-[#344B38] uppercase mb-1.5">
                          Official Company URL <span className="text-[#585E53] font-normal">(Optional)</span>
                        </label>
                        <input
                          id="cg-official-url"
                          type="url"
                          value={answers.officialWebsiteUrl || ''}
                          onChange={(e) => {
                            setAnswers((prev) => ({ ...prev, officialWebsiteUrl: e.target.value }));
                            if (officialUrlError) setOfficialUrlError(null);
                          }}
                          placeholder="https://company.com"
                          className={`h-11 w-full min-w-0 rounded-sm border ${
                            officialUrlError ? 'border-[#99342C]' : 'border-[#C9D0B6]'
                          } bg-[#EEF1DF]/60 px-3.5 font-mono text-xs sm:text-sm text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none`}
                        />
                        {officialUrlError && (
                          <p role="alert" className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-[#99342C]">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{officialUrlError}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {isVerifying && (
                      <div
                        aria-live="polite"
                        className="rounded-sm border border-[#9EC4A2] bg-[#EEF1DF] p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-xs font-bold text-[#344B38]">
                          <span className="inline-flex items-center gap-2">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#567254] shrink-0" aria-hidden="true" />
                            <span>Running Background Verification...</span>
                          </span>
                          <span className="text-[11px] text-[#585E53]">Step {verifyStageIdx + 1} of 6</span>
                        </div>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[11px]">
                          {[
                            'Checking submitted URL',
                            'Verifying company identity',
                            'Inspecting job posting',
                            'Checking application destination',
                            'Reviewing threat intelligence',
                            'Preparing final assessment',
                          ].map((label, idx) => (
                            <li
                              key={label}
                              className={`flex items-center gap-2 rounded-xs px-2 py-1 ${
                                idx === verifyStageIdx
                                  ? 'bg-[#344B38] text-[#F7F7EF] font-semibold'
                                  : idx < verifyStageIdx
                                  ? 'text-[#2F6B3F]'
                                  : 'text-[#777D72]'
                              }`}
                            >
                              <span className="shrink-0">{idx < verifyStageIdx ? '•' : `0${idx + 1}`}</span>
                              <span className="truncate">{label}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="font-mono text-[10px] text-[#585E53]">
                          Only confirmed checks will be marked verified in your final report.
                        </p>
                      </div>
                    )}

                    {/* Optional Expandable Additional Context Textarea */}
                    <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/55 p-3.5">
                      <button
                        type="button"
                        onClick={() => setNotesOpen((prev) => !prev)}
                        aria-expanded={notesOpen || Boolean(answers.additionalDetails)}
                        className="flex w-full items-center justify-between gap-2 text-left font-mono text-xs font-semibold text-[#344B38] cursor-pointer"
                      >
                        <span>Additional Context or Message Notes (Optional)</span>
                        <span className="text-[11px] text-[#567254]">
                          {notesOpen || Boolean(answers.additionalDetails) ? 'Hide' : '+ Add notes'}
                        </span>
                      </button>

                      {(notesOpen || Boolean(answers.additionalDetails)) && (
                        <div className="mt-3 space-y-2">
                          <label htmlFor="cg-details-input" className="sr-only">
                            Additional context or unusual details
                          </label>
                          <p className="text-[11px] text-[#8A5A14] font-mono">
                            Remove phone numbers, emails, IDs, or personal details before writing.
                          </p>
                          <textarea
                            id="cg-details-input"
                            rows={3}
                            maxLength={1200}
                            value={answers.additionalDetails || ''}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, additionalDetails: e.target.value }))
                            }
                            placeholder="Optional notes (e.g., asked for ₹1,200 registration fee after WhatsApp message)..."
                            className="w-full rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] p-3 font-mono text-xs text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3.5 flex items-start gap-2.5 text-xs text-[#585E53] leading-relaxed">
                      <Lock className="h-4 w-4 text-[#567254] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Links are checked for impersonation and domain match without executing website scripts or auto-opening links.
                      </span>
                    </div>
                  </div>

                  <div className="mt-7 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 border-t border-[#DDE2CB] pt-5">
                    <button
                      type="button"
                      onClick={handleBack}
                      disabled={isVerifying}
                      className="inline-flex min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 w-full sm:w-auto items-center justify-center gap-1.5 rounded-sm border border-[#A9B99B] bg-[#EEF1DF] px-4 py-2 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] disabled:opacity-50 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Back</span>
                    </button>

                    <button
                      type="submit"
                      disabled={isVerifying}
                      className="btn-sage-primary inline-flex min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-sm px-6 py-2.5 font-mono text-xs font-bold disabled:opacity-70 cursor-pointer"
                    >
                      {isVerifying ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                          <span>Verifying Opportunity...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Verify Opportunity</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Calm Supporting Sidebar (4 cols) */}
            <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
              <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5 shadow-xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#567254] shrink-0" aria-hidden="true" />
                  <h2 className="editorial-tag text-[#344B38] normal-case tracking-normal font-semibold">
                    Safety Guidelines
                  </h2>
                </div>
                <ul className="mt-3 space-y-2 text-xs text-[#585E53] leading-relaxed">
                  <li>Never share OTPs, UPI PINs, passwords, or CVV numbers during hiring.</li>
                  <li>Legitimate recruiters do not collect security deposits or onboarding fees.</li>
                  <li>Verify any Google Form or short link directly against the employer&rsquo;s website.</li>
                </ul>
              </div>

              <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5 space-y-2.5 shadow-xs">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#585E53] block">
                  Assessment Snapshot
                </span>
                {answers.companyName || answers.opportunityType ? (
                  <>
                    {answers.companyName && (
                      <p className="font-display text-sm font-bold text-[#344B38] truncate">
                        {answers.companyName}
                      </p>
                    )}
                    {answers.opportunityType && (
                      <p className="font-mono text-xs font-semibold text-[#567254]">
                        {answers.opportunityType}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[#585E53] leading-relaxed">
                    Checking recruiter identity, interview rigor, fee requests, and application link authenticity across 4 short stages.
                  </p>
                )}

                <div className="border-t border-[#DDE2CB] pt-2.5 flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-[#585E53]">
                    {currentPromptNumber > 1
                      ? `Stage ${activeStageNumber} of ${CAREER_GUARD_STAGES.length} · Beta`
                      : 'Draft session · Beta'}
                  </span>
                  <button
                    type="button"
                    onClick={handleStartFresh}
                    className="inline-flex items-center gap-1.5 text-[#585E53] hover:text-[#344B38] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Reset Check</span>
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* 3. RESULTS REPORT */}
      {stage === 'results' && report && (
        <div className="mx-auto max-w-5xl mt-6 sm:mt-8">
          <CareerGuardResults report={report} onStartNew={handleStartFresh} />
        </div>
      )}
    </div>
  );
}

export default CareerGuard;
