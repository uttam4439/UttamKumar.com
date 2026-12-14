import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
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
  type CareerGuardStageIcon,
} from '../data/careerGuardQuestions';
import seoRoutes from '../data/seoRoutes.json';
import { usePageSeo } from '../hooks/usePageSeo';
import { runCareerGuardVerification } from '../services/careerGuardService';
import type { CareerGuardAnswers, CareerGuardAssessmentReport } from '../types/careerGuard';
import { validateExternalUrlSyntax } from '../utils/careerGuardUrl';
import { CareerGuardResults } from '../components/CareerGuardResults';

const CareerGuardDevPanel = import.meta.env.DEV
  ? lazy(() => import('../components/CareerGuardDevPanel'))
  : null;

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
  usePageSeo({
    title: seoRoutes.careerGuard.title,
    description: seoRoutes.careerGuard.description,
    canonicalPath: '/career-guard',
  });

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  const [stage, setStage] = useState<ViewStage>('intro');
  const [answers, setAnswers] = useState<CareerGuardAnswers>(() => loadDraftAnswers() ?? INITIAL_ANSWERS);
  const [currentStepId, setCurrentStepId] = useState<string>('q1');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [officialUrlError, setOfficialUrlError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [report, setReport] = useState<CareerGuardAssessmentReport | null>(null);

  const visibleQuestions = useMemo(() => getVisibleQuestions(answers), [answers]);
  const isUrlStep = currentStepId === URL_STEP_ID;

  const activeQuestionIndex = useMemo(() => {
    if (isUrlStep) return visibleQuestions.length;
    const found = visibleQuestions.findIndex((q) => q.id === currentStepId);
    return found >= 0 ? found : 0;
  }, [isUrlStep, visibleQuestions, currentStepId]);

  const currentQuestion = !isUrlStep ? visibleQuestions[activeQuestionIndex] ?? visibleQuestions[0] : null;
  const activeStageNumber = isUrlStep ? 6 : currentQuestion?.stageNumber ?? 1;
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
    setAnswers(INITIAL_ANSWERS);
    setCurrentStepId('q1');
    setUrlError(null);
    setOfficialUrlError(null);
    setReport(null);
    setStage('questionnaire');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSingle = (field: keyof CareerGuardAnswers, value: string) => {
    setAnswers((prev) => {
      const next = { ...prev, [field]: value };
      // Clear stale conditional answers if parent choice changed cleanly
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
      const next = existing.includes(option)
        ? existing.filter((item) => item !== option)
        : [...existing, option];
      return { ...prev, requestedDocuments: next };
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
    try {
      const assessmentReport = await runCareerGuardVerification(answers);
      setReport(assessmentReport);
      try {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore
      }
      setStage('results');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsVerifying(false);
    }
  };

  const activeWarning = currentQuestion?.getWarning?.(answers) ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#F1F0E9]">
      {/* Top Page Header (Consistent with About, Companies, and Contact pages) */}
      <div className="border-b border-[#2B2E27] pb-6 sm:pb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#2B2E27] bg-[#181A16] text-[#C7FF43]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          </span>
          <div>
            <span className="editorial-tag text-[#C7FF43] block normal-case tracking-normal font-semibold">
              CareerGuard by Opportunity Finder
            </span>
            <span className="font-mono text-[11px] text-[#85877D]">
              Recruitment Safety &amp; Official URL Verification
            </span>
          </div>
        </div>

        <span className="font-mono text-[11px] text-[#85877D]">
          Free to use. No account required.
        </span>
      </div>

      {/* 1. INTRODUCTION SCREEN */}
      {stage === 'intro' && (
        <div className="mt-8 sm:mt-10 space-y-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left Intro Copy & Primary Action */}
            <div className="lg:col-span-7">
              <h1 className="font-display text-[clamp(1.75rem,4.5vw,3.25rem)] font-black tracking-tight text-[#F1F0E9] leading-[1.08] text-balance">
                Check Before You Trust.
              </h1>

              <p className="mt-4 text-sm sm:text-base leading-[1.65] text-[#B1B3A9] max-w-[60ch] text-pretty">
                Not every job offer is genuine. Evaluate recruitment messages, identify suspicious payment requests and verify application links before sharing your information.
              </p>

              <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-4">
                <button
                  type="button"
                  onClick={handleStartFresh}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-6 py-2.5 font-mono text-xs font-bold text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 motion-reduce:transform-none cursor-pointer"
                >
                  <span>Start Security Check</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>

                <span className="font-mono text-xs text-[#85877D]">
                  Free to use. No account required.
                </span>
              </div>
            </div>

            {/* Right Assessment Journey Visual (Editorial 3-Stage Step Diagram) */}
            <div className="lg:col-span-5 rounded-sm border border-[#2B2E27] bg-[#181A16] divide-y divide-[#2B2E27]">
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#F1F0E9]">
                  How the Security Check Works
                </span>
                <span className="font-mono text-[10px] text-[#85877D]">3 Stages</span>
              </div>

              <div className="p-4 sm:p-5 flex items-start gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#2B2E27] bg-[#111310] font-mono text-xs font-bold text-[#C7FF43]">
                  01
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#F1F0E9]">
                    <Mail className="h-3.5 w-3.5 text-[#C7FF43] shrink-0" aria-hidden="true" />
                    <span>Recruiter &amp; Context</span>
                  </div>
                  <p className="mt-1 text-xs text-[#B1B3A9] leading-relaxed">
                    Review where the offer arrived, sender email domains, and interview steps.
                  </p>
                </div>
              </div>

              <div className="p-4 sm:p-5 flex items-start gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#2B2E27] bg-[#111310] font-mono text-xs font-bold text-[#C7FF43]">
                  02
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#F1F0E9]">
                    <Wallet className="h-3.5 w-3.5 text-[#C7FF43] shrink-0" aria-hidden="true" />
                    <span>Fees &amp; Document Screening</span>
                  </div>
                  <p className="mt-1 text-xs text-[#B1B3A9] leading-relaxed">
                    Flag registration deposits, personal UPI requests, and premature ID/OTP demands.
                  </p>
                </div>
              </div>

              <div className="p-4 sm:p-5 flex items-start gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#2B2E27] bg-[#111310] font-mono text-xs font-bold text-[#C7FF43]">
                  03
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#F1F0E9]">
                    <Link2 className="h-3.5 w-3.5 text-[#C7FF43] shrink-0" aria-hidden="true" />
                    <span>Domain &amp; URL Inspection</span>
                  </div>
                  <p className="mt-1 text-xs text-[#B1B3A9] leading-relaxed">
                    Compare against Opportunity Finder&rsquo;s 743 verified company portals and detect lookalikes.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Privacy Standard & Honest Disclaimer */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-[#2B2E27] pt-6">
            <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-4 sm:p-5 flex items-start gap-3">
              <Lock className="h-4 w-4 text-[#C7FF43] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-[#B1B3A9] leading-relaxed">
                <strong className="font-mono text-[#F1F0E9] block mb-1">
                  Privacy Notice
                </strong>
                Your assessment should not require passwords, OTPs, bank details or unnecessary personal information.
              </div>
            </div>

            <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-4 sm:p-5 flex items-start gap-3">
              <Info className="h-4 w-4 text-[#70C8FF] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-[#B1B3A9] leading-relaxed">
                <strong className="font-mono text-[#F1F0E9] block mb-1">
                  Risk Assessment Disclaimer
                </strong>
                CareerGuard provides transparent risk assessments based on your inputs and available technical signals, not guaranteed fraud detection.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. GUIDED QUESTIONNAIRE & URL VERIFICATION STAGE */}
      {stage === 'questionnaire' && (
        <div className="mt-8 space-y-6">
          {/* Restrained Multi-Stage Progress Indicator */}
          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-4 sm:p-5">
            {/* Desktop 6-Stage Stepper */}
            <div className="hidden lg:grid lg:grid-cols-6 gap-2 mb-3">
              {CAREER_GUARD_STAGES.map((st) => {
                const isCompleted = st.stepNumber < activeStageNumber;
                const isCurrent = st.stepNumber === activeStageNumber;
                return (
                  <div
                    key={st.stepNumber}
                    className={`flex items-center gap-2 rounded-sm border px-2.5 py-2 font-mono text-[11px] transition-colors ${
                      isCurrent
                        ? 'border-[#C7FF43] bg-[#C7FF43]/10 text-[#F1F0E9] font-bold'
                        : isCompleted
                        ? 'border-[#2B2E27] bg-[#111310] text-[#C7FF43]'
                        : 'border-[#2B2E27] bg-[#111310] text-[#85877D]'
                    }`}
                  >
                    <span className="shrink-0">
                      {isCompleted ? (
                        <Check className="h-3.5 w-3.5 text-[#C7FF43]" aria-hidden="true" />
                      ) : (
                        <span>0{st.stepNumber}</span>
                      )}
                    </span>
                    <span className="truncate">{st.shortLabel}</span>
                  </div>
                );
              })}
            </div>

            {/* Mobile & Summary Header */}
            <div className="flex items-center justify-between gap-2 font-mono text-xs">
              <span className="font-bold text-[#C7FF43]">
                Stage {activeStageNumber} of 6:{' '}
                <span className="text-[#F1F0E9]">
                  {CAREER_GUARD_STAGES[activeStageNumber - 1]?.title}
                </span>
              </span>
              <span className="text-[#85877D] shrink-0">
                Step {currentPromptNumber} of {totalPrompts}
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Assessment progress"
              className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#111310]"
            >
              <div
                className="h-full bg-[#C7FF43] transition-all duration-200 motion-reduce:transition-none"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Primary Assessment Area (8 cols) */}
            <div className="lg:col-span-8 min-w-0">
              {!isUrlStep && currentQuestion ? (
                <div
                  key={currentQuestion.id}
                  className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7 transition-opacity duration-150 motion-reduce:transition-none"
                >
                  {/* 1. Small section identifier */}
                  <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#C7FF43]">
                    <SectionIcon name={currentQuestion.sectionIcon} className="h-3.5 w-3.5 shrink-0" />
                    <span>{currentQuestion.sectionLabel}</span>
                  </div>

                  {/* 2. Main question heading */}
                  <h1 className="mt-2.5 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F1F0E9] leading-snug">
                    {currentQuestion.prompt}
                  </h1>

                  {/* 3. Short explanation */}
                  {currentQuestion.helperText && (
                    <p className="mt-2 text-xs sm:text-sm text-[#B1B3A9] leading-relaxed max-w-[60ch]">
                      {currentQuestion.helperText}
                    </p>
                  )}

                  {currentQuestion.privacyWarning && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-sm border border-[#FF8A47]/40 bg-[#FF8A47]/10 p-3.5 text-xs text-[#F1F0E9]">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF8A47] mt-0.5" aria-hidden="true" />
                      <span>{currentQuestion.privacyWarning}</span>
                    </div>
                  )}

                  {/* 4. Clear answer options */}
                  {currentQuestion.inputType === 'single' && currentQuestion.options && (
                    <div
                      role="radiogroup"
                      aria-label={currentQuestion.prompt}
                      className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                    >
                      {currentQuestion.options.map((opt) => {
                        const selected = answers[currentQuestion.field] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => handleSelectSingle(currentQuestion.field, opt)}
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-sm border px-4 py-2.5 text-left text-xs sm:text-sm transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#C7FF43] cursor-pointer ${
                              selected
                                ? 'border-[#C7FF43] bg-[#C7FF43]/12 text-[#F1F0E9] font-semibold'
                                : 'border-[#2B2E27] bg-[#111310] text-[#B1B3A9] hover:border-[#85877D] hover:text-[#F1F0E9]'
                            }`}
                          >
                            <span className="leading-snug">{opt}</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                selected
                                  ? 'border-[#C7FF43] bg-[#C7FF43] text-[#111310]'
                                  : 'border-[#585A52]'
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
                    <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {currentQuestion.options.map((opt) => {
                        const selected = (answers.requestedDocuments ?? []).includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            role="checkbox"
                            aria-checked={selected}
                            onClick={() => handleToggleMulti(opt)}
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-sm border px-4 py-2.5 text-left text-xs sm:text-sm transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#C7FF43] cursor-pointer ${
                              selected
                                ? 'border-[#C7FF43] bg-[#C7FF43]/12 text-[#F1F0E9] font-semibold'
                                : 'border-[#2B2E27] bg-[#111310] text-[#B1B3A9] hover:border-[#85877D] hover:text-[#F1F0E9]'
                            }`}
                          >
                            <span className="leading-snug">{opt}</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-xs border ${
                                selected
                                  ? 'border-[#C7FF43] bg-[#C7FF43] text-[#111310]'
                                  : 'border-[#585A52]'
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
                        className="h-11 w-full rounded-sm border border-[#2B2E27] bg-[#111310] px-3.5 font-mono text-xs sm:text-sm text-[#F1F0E9] placeholder-[#85877D] focus:border-[#C7FF43] focus:outline-none"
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
                        className="w-full rounded-sm border border-[#2B2E27] bg-[#111310] p-3.5 font-mono text-xs sm:text-sm text-[#F1F0E9] placeholder-[#85877D] focus:border-[#C7FF43] focus:outline-none"
                      />
                    </div>
                  )}

                  {/* Suspicious Selection Warning */}
                  {activeWarning && (
                    <div
                      role="status"
                      className={`mt-5 flex items-start gap-3 rounded-sm border p-3.5 text-xs leading-relaxed ${
                        activeWarning.severity === 'critical'
                          ? 'border-red-500/45 bg-red-500/10 text-red-200'
                          : activeWarning.severity === 'warning'
                          ? 'border-[#FF8A47]/45 bg-[#FF8A47]/10 text-[#F1F0E9]'
                          : 'border-[#70C8FF]/40 bg-[#70C8FF]/10 text-[#F1F0E9]'
                      }`}
                    >
                      <AlertTriangle
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          activeWarning.severity === 'critical'
                            ? 'text-red-400'
                            : activeWarning.severity === 'warning'
                            ? 'text-[#FF8A47]'
                            : 'text-[#70C8FF]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{activeWarning.message}</span>
                    </div>
                  )}

                  {/* 5. Back & Continue Navigation */}
                  <div className="mt-7 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#2B2E27] pt-5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleBack}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-4 py-2 font-mono text-xs font-bold text-[#F1F0E9] hover:border-[#85877D] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Back</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSkip}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm px-3 py-2 font-mono text-xs text-[#85877D] hover:text-[#F1F0E9] cursor-pointer"
                      >
                        <SkipForward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Skip</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleContinue}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-6 py-2.5 font-mono text-xs font-bold text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 motion-reduce:transform-none cursor-pointer"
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
                  className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7"
                >
                  <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#C7FF43]">
                    <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Final Step • URL Verification</span>
                  </div>

                  <h1 className="mt-2.5 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F1F0E9]">
                    Let&rsquo;s Verify the Source.
                  </h1>

                  <p className="mt-2 text-xs sm:text-sm text-[#B1B3A9] leading-relaxed max-w-[60ch]">
                    Add the job application or recruitment link. We&rsquo;ll examine its domain and available security information.
                  </p>

                  <div className="mt-6 space-y-5 min-w-0">
                    <div className="min-w-0">
                      <label htmlFor="cg-opportunity-url" className="block font-mono text-xs font-bold text-[#F1F0E9] uppercase mb-1.5">
                        Job or Internship URL <span className="text-[#C7FF43]">*</span>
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
                          urlError ? 'border-red-500' : 'border-[#2B2E27]'
                        } bg-[#111310] px-3.5 font-mono text-xs sm:text-sm text-[#F1F0E9] placeholder-[#85877D] focus:border-[#C7FF43] focus:outline-none`}
                      />
                      {urlError && (
                        <p role="alert" className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-red-400">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{urlError}</span>
                        </p>
                      )}
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="cg-official-url" className="block font-mono text-xs font-bold text-[#F1F0E9] uppercase mb-1.5">
                        Official Company Website URL <span className="text-[#85877D] font-normal">(Optional)</span>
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
                          officialUrlError ? 'border-red-500' : 'border-[#2B2E27]'
                        } bg-[#111310] px-3.5 font-mono text-xs sm:text-sm text-[#F1F0E9] placeholder-[#85877D] focus:border-[#C7FF43] focus:outline-none`}
                      />
                      {officialUrlError && (
                        <p role="alert" className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-red-400">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{officialUrlError}</span>
                        </p>
                      )}
                    </div>

                    <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3.5 flex items-start gap-2.5 text-xs text-[#85877D] leading-relaxed">
                      <Lock className="h-4 w-4 text-[#C7FF43] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Links are inspected for domain matching, impersonation, and available server-side threat signals without executing website scripts or opening links automatically.
                      </span>
                    </div>
                  </div>

                  <div className="mt-7 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#2B2E27] pt-5">
                    <button
                      type="button"
                      onClick={handleBack}
                      disabled={isVerifying}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-4 py-2 font-mono text-xs font-bold text-[#F1F0E9] hover:border-[#85877D] disabled:opacity-50 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Back</span>
                    </button>

                    <button
                      type="submit"
                      disabled={isVerifying}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-6 py-2.5 font-mono text-xs font-bold text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-70 motion-reduce:transform-none cursor-pointer"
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
            <aside className="lg:col-span-4 space-y-4">
              <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#C7FF43] shrink-0" aria-hidden="true" />
                  <h2 className="editorial-tag text-[#F1F0E9] normal-case tracking-normal font-semibold">
                    Safety Guidelines
                  </h2>
                </div>
                <ul className="mt-3 space-y-2 text-xs text-[#B1B3A9] leading-relaxed">
                  <li>Never share OTPs, UPI PINs, passwords, or CVV numbers during hiring.</li>
                  <li>Legitimate recruiters do not collect security deposits or onboarding fees.</li>
                  <li>Verify any Google Form or short link directly against the employer&rsquo;s website.</li>
                </ul>
              </div>

              {(answers.companyName || answers.opportunityType) && (
                <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 space-y-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#85877D] block">
                    Current Assessment Context
                  </span>
                  {answers.companyName && (
                    <p className="font-display text-sm font-bold text-[#F1F0E9] truncate">
                      {answers.companyName}
                    </p>
                  )}
                  {answers.opportunityType && (
                    <p className="font-mono text-xs text-[#C7FF43]">{answers.opportunityType}</p>
                  )}
                  <button
                    type="button"
                    onClick={handleStartFresh}
                    className="mt-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-[#85877D] hover:text-[#F1F0E9] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Reset Assessment</span>
                  </button>
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* 3. RESULTS REPORT */}
      {stage === 'results' && report && (
        <div className="mt-8">
          <CareerGuardResults report={report} onStartNew={handleStartFresh} />
        </div>
      )}

      {/* DEV-ONLY TESTING MODE (Statically eliminated from production builds) */}
      {import.meta.env.DEV && CareerGuardDevPanel && (
        <Suspense fallback={null}>
          <CareerGuardDevPanel
            currentReport={report}
            onLoadReport={(loadedReport, loadedAnswers) => {
              setAnswers(loadedAnswers);
              setReport(loadedReport);
              setStage('results');
            }}
            onCleared={() => {
              setAnswers(INITIAL_ANSWERS);
              setReport(null);
              setCurrentStepId('q1');
              setStage('intro');
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default CareerGuard;
