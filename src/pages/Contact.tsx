import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, CheckCircle2, ExternalLink, Github, Loader2, Mail, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { SelectDropdown } from '../components/SelectDropdown';
import { PageContainer } from '../components/ui/PageContainer';
import { SectionHeader } from '../components/ui/SectionHeader';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { usePageSeo } from '../hooks/usePageSeo';
import seoRoutes from '../data/seoRoutes.json';
import {
  submitActiveOpportunity,
  submitOpportunity,
  type SubmissionResponse,
} from '../services/submissionService';
import {
  ACTIVE_OPPORTUNITY_TYPES,
  type ActiveOpportunityType,
  type CompensationPeriod,
  type CompensationStatus,
} from '../types/activeOpportunity';
import {
  formatCalendarDate,
  validateActiveOpportunitySubmission,
} from '../utils/activeOpportunityEngine';
import { isValidHttpUrl } from '../utils/jobValidation';
import { buildStaticPageSeoData } from '../utils/seoMetadata';

type SubmissionType = 'active_opportunity' | 'submit' | 'report' | 'feedback';

interface ContactLocationState {
  type?: SubmissionType;
  companyName?: string;
  officialUrl?: string;
}

interface ActiveFormState {
  fullName: string;
  email: string;
  type: SubmissionType;
  companyName: string;
  title: string;
  opportunityType: ActiveOpportunityType;
  location: string;
  compensationStatus: CompensationStatus;
  salaryMin: string;
  salaryMax: string;
  compensationCurrency: string;
  compensationPeriod: CompensationPeriod;
  applicationStart: string;
  applicationEnd: string;
  sourceName: string;
  sourceUrl: string;
  applicationUrl: string;
  eligibility: string;
  description: string;
  officialUrl: string;
  message: string;
}

const INITIAL_FORM: ActiveFormState = {
  fullName: '',
  email: '',
  type: 'active_opportunity',
  companyName: '',
  title: '',
  opportunityType: 'Internship',
  location: '',
  compensationStatus: 'Not disclosed',
  salaryMin: '',
  salaryMax: '',
  compensationCurrency: 'INR',
  compensationPeriod: 'monthly',
  applicationStart: '',
  applicationEnd: '',
  sourceName: '',
  sourceUrl: '',
  applicationUrl: '',
  eligibility: '',
  description: '',
  officialUrl: '',
  message: '',
};

const COMPANY_LOOKUP = new Map(ALL_COMPANIES.map((c) => [c.name.trim().toLowerCase(), c]));

export function Contact() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [formData, setFormData] = useState<ActiveFormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof ActiveFormState, string>>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<SubmissionResponse | null>(null);

  const hasQueryParams = Boolean(location.search);

  usePageSeo(
    buildStaticPageSeoData({
      path: '/contact',
      name: 'Contact & Submit Active Opportunity',
      title: seoRoutes.contact.title,
      description: seoRoutes.contact.description,
      robots: hasQueryParams ? 'noindex, follow' : 'index, follow',
    }),
  );

  useEffect(() => {
    const state = (location.state as ContactLocationState | null) ?? null;
    const typeParam = searchParams.get('type') ?? state?.type;
    const companyParam = searchParams.get('company') ?? state?.companyName;
    const urlParam = searchParams.get('url') ?? state?.officialUrl;

    setFormData((prev) => ({
      ...prev,
      type:
        typeParam === 'active_opportunity' ||
        typeParam === 'submit' ||
        typeParam === 'report' ||
        typeParam === 'feedback'
          ? typeParam
          : prev.type,
      companyName: companyParam ?? prev.companyName,
      officialUrl: urlParam ?? prev.officialUrl,
    }));
  }, [searchParams, location.state]);

  const matchedDirectoryCompany = useMemo(() => {
    const key = formData.companyName.trim().toLowerCase();
    return key ? COMPANY_LOOKUP.get(key) : undefined;
  }, [formData.companyName]);

  const clearFieldError = (field: keyof ActiveFormState) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (serverError) setServerError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setServerError(null);

    if (formData.type === 'active_opportunity') {
      const inputPayload = {
        companyId: matchedDirectoryCompany?.id ?? null,
        companyName: formData.companyName,
        title: formData.title,
        opportunityType: formData.opportunityType,
        location: formData.location,
        compensationStatus: formData.compensationStatus,
        salaryMin:
          formData.compensationStatus === 'Disclosed' && formData.salaryMin.trim()
            ? Number(formData.salaryMin)
            : null,
        salaryMax:
          formData.compensationStatus === 'Disclosed' && formData.salaryMax.trim()
            ? Number(formData.salaryMax)
            : null,
        compensationCurrency: formData.compensationCurrency || 'INR',
        compensationPeriod:
          formData.compensationStatus === 'Disclosed' ? formData.compensationPeriod : null,
        applicationStart: formData.applicationStart || null,
        applicationEnd: formData.applicationEnd,
        sourceName: formData.sourceName,
        sourceUrl: formData.sourceUrl,
        applicationUrl: formData.applicationUrl,
        eligibility: formData.eligibility,
        description: formData.description,
        fullName: formData.fullName,
        email: formData.email,
      };

      const validation = validateActiveOpportunitySubmission(inputPayload);
      if (!validation.valid) {
        setErrors(validation.errors as Partial<Record<keyof ActiveFormState, string>>);
        return;
      }

      setIsSubmitting(true);
      try {
        const result = await submitActiveOpportunity(inputPayload);
        if (result.success) {
          setSubmissionResult(result);
          setIsSubmitted(true);
        } else {
          setServerError(
            result.error?.message ||
              'Unable to queue submission in Google Spreadsheet. Please check your connection and retry.',
          );
        }
      } catch (err) {
        setServerError(err instanceof Error ? err.message : 'Unexpected submission error.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Career page submission, broken link report, or general feedback
    const legacyErrors: Partial<Record<keyof ActiveFormState, string>> = {};
    if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      legacyErrors.email = 'Please provide a valid email address.';
    }
    if (!formData.companyName.trim()) {
      legacyErrors.companyName =
        formData.type === 'feedback' ? 'Subject / Topic is required.' : 'Company name is required.';
    }
    if (formData.type === 'submit' || formData.type === 'report') {
      if (!formData.officialUrl.trim() || !isValidHttpUrl(formData.officialUrl.trim())) {
        legacyErrors.officialUrl = 'Please provide a valid http(s) URL (e.g., https://company.com/careers).';
      }
    }
    if (!formData.message.trim()) {
      legacyErrors.message = 'Please provide a brief description or message.';
    }
    setErrors(legacyErrors);
    if (Object.keys(legacyErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await submitOpportunity({
        submissionType: formData.type,
        fullName: formData.fullName,
        email: formData.email,
        companyName: formData.companyName,
        officialUrl: formData.officialUrl,
        message: formData.message,
      });
      if (result.success) {
        setSubmissionResult(result);
        setIsSubmitted(true);
      } else {
        setServerError(
          result.error?.message || 'Submission could not be completed. Please retry.',
        );
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unexpected submission error.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData(INITIAL_FORM);
    setErrors({});
    setServerError(null);
    setSubmissionResult(null);
    setIsSubmitted(false);
  };

  const inputClass = (hasError?: boolean) =>
    `of-input h-11 w-full px-3.5 text-sm placeholder:text-[#74796F] ${
      hasError ? '!border-[#99342C]' : ''
    }`;

  return (
    <PageContainer className="py-8 sm:py-10 text-[#30372F]">
      <SectionHeader
        eyebrow="Curated Review Queue"
        eyebrowIcon={Send}
        title="Submit an Opportunity or Report"
        headingLevel="h1"
        description="Submissions enter our Google Spreadsheet review queue in Pending status. Opportunities become publicly visible in Active Opportunities only after manual source and link verification."
      />

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Main Form / Confirmation */}
        <div className="lg:col-span-8 min-w-0">
          {isSubmitted ? (
            <div className="of-surface p-6 sm:p-8">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#354B3B] text-[#F8F8F0]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-5 text-xs font-semibold text-[#567254]">
                Queued for Manual Review
              </p>
              <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#354B3B]">
                Submission Received (Pending Verification)
              </h2>
              <p className="mt-2.5 text-xs sm:text-sm text-[#585E53] leading-relaxed">
                {formData.type === 'active_opportunity'
                  ? 'Your active opportunity details were sent to the Google Spreadsheet review queue. It will not publish automatically until source links, dates, and official URLs are manually verified.'
                  : formData.type === 'submit'
                    ? 'Your company career portal submission has been sent to our spreadsheet queue for manual verification before adding to the Company Directory.'
                    : formData.type === 'report'
                      ? 'Your correction report has been recorded for manual review.'
                      : 'Thank you for your feedback. Our team will review your message.'}
              </p>

              <div className="of-surface-soft mt-5 p-4 text-xs text-[#585E53] space-y-1.5">
                {submissionResult?.submissionId && (
                  <p>
                    <strong className="text-[#354B3B]">Submission ID:</strong>{' '}
                    <span className="font-semibold text-[#265C35]">{submissionResult.submissionId}</span>
                  </p>
                )}
                <p>
                  <strong className="text-[#354B3B]">Queue Status:</strong> Pending manual approval
                </p>
                {submissionResult?.persisted === 'google_sheets' && (
                  <p className="flex items-center gap-1.5 font-medium text-[#265C35]">
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Stored in Google Spreadsheet Pending Queue</span>
                  </p>
                )}
                {formData.type === 'active_opportunity' ? (
                  <>
                    <p><strong className="text-[#354B3B]">Organization:</strong> {formData.companyName}</p>
                    <p><strong className="text-[#354B3B]">Title:</strong> {formData.title}</p>
                    <p><strong className="text-[#354B3B]">Closing Date:</strong> {formatCalendarDate(formData.applicationEnd)} (Asia/Kolkata)</p>
                    <p className="truncate"><strong className="text-[#354B3B]">Source URL:</strong> {formData.sourceUrl}</p>
                    <p className="truncate"><strong className="text-[#354B3B]">Application URL:</strong> {formData.applicationUrl}</p>
                  </>
                ) : (
                  <>
                    <p><strong className="text-[#354B3B]">Subject:</strong> {formData.companyName}</p>
                    {formData.officialUrl && (
                      <p className="truncate"><strong className="text-[#354B3B]">URL:</strong> {formData.officialUrl}</p>
                    )}
                  </>
                )}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="btn-sage-secondary inline-flex min-h-[42px] items-center gap-2 px-4 py-2 text-xs sm:text-sm"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Submit Another</span>
                </button>
                <Link
                  to={formData.type === 'active_opportunity' ? '/active-opportunities' : '/companies'}
                  className="btn-sage-primary inline-flex min-h-[42px] items-center justify-center px-5 py-2 text-xs sm:text-sm"
                >
                  {formData.type === 'active_opportunity'
                    ? 'View Active Opportunities'
                    : 'Explore Company Directory'}
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="of-surface p-5 sm:p-7 space-y-5"
            >
              <div className="border-b border-[#E4E7D4] pb-4">
                <h2 className="font-display text-lg font-bold text-[#354B3B]">
                  {formData.type === 'active_opportunity'
                    ? 'Submit Active Opportunity'
                    : formData.type === 'submit'
                      ? 'Submit Career Page / Opportunity'
                      : formData.type === 'report'
                        ? 'Report Expired Listing / Broken Link'
                        : 'General Feedback / Question'}
                </h2>
              </div>

              {/* Submission Type Selector */}
              <div>
                <label htmlFor="submissionType" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                  Submission Type *
                </label>
                <SelectDropdown
                  id="submissionType"
                  value={formData.type}
                  onChange={(e) => {
                    setErrors({});
                    setServerError(null);
                    setFormData({ ...formData, type: e.target.value as SubmissionType });
                  }}
                  selectClassName="h-11 bg-[#FCFBF7] text-sm !pr-10"
                >
                  <option value="active_opportunity">Submit Active Opportunity (Pending Review Queue)</option>
                  <option value="submit">Submit Career Page / Opportunity</option>
                  <option value="report">Report Expired Listing / Broken Link</option>
                  <option value="feedback">General Feedback / Question</option>
                </SelectDropdown>
                <p className="mt-1.5 text-[11px] text-[#585E53]">
                  {formData.type === 'active_opportunity'
                    ? 'For time-bound internships, jobs, or drives with a closing date and source announcement.'
                    : formData.type === 'submit'
                      ? 'For permanent official company career portals to add to the Company Directory.'
                      : 'Help us keep directory and active opportunity links accurate.'}
                </p>
              </div>

              {/* Submitter Identity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="fullName" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                    Your Name <span className="font-normal text-[#585E53]">(Optional)</span>
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    placeholder="e.g. Uttam Kumar"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className={inputClass()}
                  />
                </div>

                <div>
                  <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                    Contact Email *
                  </label>
                  <input
                    id="email"
                    type="email"
                    placeholder="you@domain.com"
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      clearFieldError('email');
                    }}
                    className={inputClass(Boolean(errors.email))}
                  />
                  {errors.email && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-[#99342C]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.email}</span>
                    </p>
                  )}
                </div>
              </div>

              {formData.type === 'active_opportunity' ? (
                <>
                  {/* Organization + Linked Directory Match */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="companyName" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Organization / Company Name *
                      </label>
                      <input
                        id="companyName"
                        type="text"
                        placeholder="e.g. UIDAI Technology Centre"
                        value={formData.companyName}
                        onChange={(e) => {
                          setFormData({ ...formData, companyName: e.target.value });
                          clearFieldError('companyName');
                        }}
                        className={inputClass(Boolean(errors.companyName))}
                      />
                      {matchedDirectoryCompany && (
                        <p className="mt-1 text-[11px] font-medium text-[#265C35]">
                          Linked to Company Directory: {matchedDirectoryCompany.name} ({matchedDirectoryCompany.id})
                        </p>
                      )}
                      {errors.companyName && (
                        <p className="mt-1 text-xs text-[#99342C]">{errors.companyName}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="opportunityType" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Opportunity Type *
                      </label>
                      <SelectDropdown
                        id="opportunityType"
                        value={formData.opportunityType}
                        onChange={(e) => {
                          setFormData({
                            ...formData,
                            opportunityType: e.target.value as ActiveOpportunityType,
                          });
                          clearFieldError('opportunityType');
                        }}
                        selectClassName="h-11 bg-[#FCFBF7] text-sm !pr-10"
                      >
                        {ACTIVE_OPPORTUNITY_TYPES.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </SelectDropdown>
                    </div>
                  </div>

                  {/* Title & Location */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="opportunityTitle" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Opportunity Title *
                      </label>
                      <input
                        id="opportunityTitle"
                        type="text"
                        placeholder="e.g. UIDAI Bengaluru Internship Programme 2026"
                        value={formData.title}
                        onChange={(e) => {
                          setFormData({ ...formData, title: e.target.value });
                          clearFieldError('title');
                        }}
                        className={inputClass(Boolean(errors.title))}
                      />
                      {errors.title && <p className="mt-1 text-xs text-[#99342C]">{errors.title}</p>}
                    </div>

                    <div>
                      <label htmlFor="location" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Location *
                      </label>
                      <input
                        id="location"
                        type="text"
                        placeholder="e.g. Bengaluru or Remote"
                        value={formData.location}
                        onChange={(e) => {
                          setFormData({ ...formData, location: e.target.value });
                          clearFieldError('location');
                        }}
                        className={inputClass(Boolean(errors.location))}
                      />
                      {errors.location && <p className="mt-1 text-xs text-[#99342C]">{errors.location}</p>}
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="applicationStart" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Application Opening Date <span className="font-normal text-[#585E53]">(Optional)</span>
                      </label>
                      <input
                        id="applicationStart"
                        type="date"
                        value={formData.applicationStart}
                        onChange={(e) => {
                          setFormData({ ...formData, applicationStart: e.target.value });
                          clearFieldError('applicationStart');
                        }}
                        className={inputClass(Boolean(errors.applicationStart))}
                      />
                      <p className="mt-1 text-[11px] text-[#585E53]">
                        Leave blank if not specified in announcement.
                      </p>
                      {errors.applicationStart && (
                        <p className="mt-1 text-xs text-[#99342C]">{errors.applicationStart}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="applicationEnd" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Application Closing Date (IST) *
                      </label>
                      <input
                        id="applicationEnd"
                        type="date"
                        value={formData.applicationEnd}
                        onChange={(e) => {
                          setFormData({ ...formData, applicationEnd: e.target.value });
                          clearFieldError('applicationEnd');
                        }}
                        className={inputClass(Boolean(errors.applicationEnd))}
                      />
                      <p className="mt-1 text-[11px] text-[#585E53]">
                        Automatically expires the day after closing date in Asia/Kolkata.
                      </p>
                      {errors.applicationEnd && (
                        <p className="mt-1 text-xs text-[#99342C]">{errors.applicationEnd}</p>
                      )}
                    </div>
                  </div>

                  {/* Compensation Disclosure */}
                  <div className="of-surface-soft p-4 space-y-3">
                    <div>
                      <label htmlFor="compensationStatus" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Compensation Disclosure *
                      </label>
                      <SelectDropdown
                        id="compensationStatus"
                        value={formData.compensationStatus}
                        onChange={(e) => {
                          const nextStatus = e.target.value as CompensationStatus;
                          setFormData({
                            ...formData,
                            compensationStatus: nextStatus,
                            salaryMin: nextStatus === 'Not disclosed' ? '' : formData.salaryMin,
                            salaryMax: nextStatus === 'Not disclosed' ? '' : formData.salaryMax,
                          });
                          clearFieldError('salaryMin');
                          clearFieldError('salaryMax');
                        }}
                        selectClassName="h-10 bg-[#FCFBF7] text-sm !pr-10"
                      >
                        <option value="Not disclosed">Not disclosed (do not invent amounts)</option>
                        <option value="Disclosed">Disclosed (specify range &amp; period)</option>
                      </SelectDropdown>
                    </div>

                    {formData.compensationStatus === 'Disclosed' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label htmlFor="salaryMin" className="mb-1 block text-xs font-medium text-[#354B3B]">
                            Minimum ({formData.compensationCurrency})
                          </label>
                          <input
                            id="salaryMin"
                            type="number"
                            min="0"
                            placeholder="e.g. 25000"
                            value={formData.salaryMin}
                            onChange={(e) => {
                              setFormData({ ...formData, salaryMin: e.target.value });
                              clearFieldError('salaryMin');
                            }}
                            className={inputClass(Boolean(errors.salaryMin))}
                          />
                          {errors.salaryMin && (
                            <p className="mt-1 text-xs text-[#99342C]">{errors.salaryMin}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="salaryMax" className="mb-1 block text-xs font-medium text-[#354B3B]">
                            Maximum ({formData.compensationCurrency})
                          </label>
                          <input
                            id="salaryMax"
                            type="number"
                            min="0"
                            placeholder="e.g. 35000"
                            value={formData.salaryMax}
                            onChange={(e) => {
                              setFormData({ ...formData, salaryMax: e.target.value });
                              clearFieldError('salaryMax');
                            }}
                            className={inputClass(Boolean(errors.salaryMax))}
                          />
                          {errors.salaryMax && (
                            <p className="mt-1 text-xs text-[#99342C]">{errors.salaryMax}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="compensationPeriod" className="mb-1 block text-xs font-medium text-[#354B3B]">
                            Payment Period *
                          </label>
                          <SelectDropdown
                            id="compensationPeriod"
                            value={formData.compensationPeriod}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                compensationPeriod: e.target.value as CompensationPeriod,
                              })
                            }
                            selectClassName="h-11 bg-[#FCFBF7] text-sm !pr-10"
                          >
                            <option value="monthly">Per Month</option>
                            <option value="yearly">Per Year</option>
                            <option value="hourly">Per Hour</option>
                            <option value="one_time">One-time</option>
                          </SelectDropdown>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Separate Source vs Application URLs */}
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="sourceName" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Original Source Publisher *
                      </label>
                      <input
                        id="sourceName"
                        type="text"
                        placeholder="e.g. UIDAI LinkedIn Announcement, Official Website, Government Notification"
                        value={formData.sourceName}
                        onChange={(e) => {
                          setFormData({ ...formData, sourceName: e.target.value });
                          clearFieldError('sourceName');
                        }}
                        className={inputClass(Boolean(errors.sourceName))}
                      />
                      {errors.sourceName && (
                        <p className="mt-1 text-xs text-[#99342C]">{errors.sourceName}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="sourceUrl" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Original Announcement URL (Compulsory) *
                      </label>
                      <input
                        id="sourceUrl"
                        type="url"
                        placeholder="https://lnkd.in/p/g-_Ax2Ep"
                        value={formData.sourceUrl}
                        onChange={(e) => {
                          setFormData({ ...formData, sourceUrl: e.target.value });
                          clearFieldError('sourceUrl');
                        }}
                        className={inputClass(Boolean(errors.sourceUrl))}
                      />
                      {errors.sourceUrl && <p className="mt-1 text-xs text-[#99342C]">{errors.sourceUrl}</p>}
                    </div>

                    <div>
                      <label htmlFor="applicationUrl" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        Official Application URL (Separate Destination) *
                      </label>
                      <input
                        id="applicationUrl"
                        type="url"
                        placeholder="https://lnkd.in/d53WBznY"
                        value={formData.applicationUrl}
                        onChange={(e) => {
                          setFormData({ ...formData, applicationUrl: e.target.value });
                          clearFieldError('applicationUrl');
                        }}
                        className={inputClass(Boolean(errors.applicationUrl))}
                      />
                      <p className="mt-1 text-[11px] text-[#585E53]">
                        Stored separately from the announcement post URL and verified before publishing.
                      </p>
                      {errors.applicationUrl && (
                        <p className="mt-1 text-xs text-[#99342C]">{errors.applicationUrl}</p>
                      )}
                    </div>
                  </div>

                  {/* Eligibility & Description */}
                  <div>
                    <label htmlFor="eligibility" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                      Eligibility Criteria *
                    </label>
                    <input
                      id="eligibility"
                      type="text"
                      placeholder="e.g. Refer to official announcement details link"
                      value={formData.eligibility}
                      onChange={(e) => {
                        setFormData({ ...formData, eligibility: e.target.value });
                        clearFieldError('eligibility');
                      }}
                      className={inputClass(Boolean(errors.eligibility))}
                    />
                    {errors.eligibility && (
                      <p className="mt-1 text-xs text-[#99342C]">{errors.eligibility}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="description" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                      Opportunity Description *
                    </label>
                    <textarea
                      id="description"
                      rows={4}
                      placeholder="Summarize announced role details, stipend mention, and official details link without inventing undisclosed figures..."
                      value={formData.description}
                      onChange={(e) => {
                        setFormData({ ...formData, description: e.target.value });
                        clearFieldError('description');
                      }}
                      className={`of-input w-full p-3.5 text-sm placeholder:text-[#74796F] ${
                        errors.description ? '!border-[#99342C]' : ''
                      }`}
                    />
                    {errors.description && (
                      <p className="mt-1 text-xs text-[#99342C]">{errors.description}</p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Career Page / Report / Feedback Fields */}
                  <div>
                    <label htmlFor="companyName" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                      {formData.type === 'feedback' ? 'Subject / Topic *' : 'Company / Organization Name *'}
                    </label>
                    <input
                      id="companyName"
                      type="text"
                      placeholder={
                        formData.type === 'feedback'
                          ? 'e.g. Suggestion for search filters'
                          : 'e.g. Infosys, Razorpay, UIDAI Technology Centre'
                      }
                      value={formData.companyName}
                      onChange={(e) => {
                        setFormData({ ...formData, companyName: e.target.value });
                        clearFieldError('companyName');
                      }}
                      className={inputClass(Boolean(errors.companyName))}
                    />
                    {errors.companyName && (
                      <p className="mt-1 text-xs text-[#99342C]">{errors.companyName}</p>
                    )}
                  </div>

                  {(formData.type === 'submit' || formData.type === 'report') && (
                    <div>
                      <label htmlFor="officialUrl" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                        {formData.type === 'submit'
                          ? 'Official Career Portal / Vacancy URL *'
                          : 'Affected Career or Opportunity URL *'}
                      </label>
                      <input
                        id="officialUrl"
                        type="url"
                        placeholder="https://company.com/careers"
                        value={formData.officialUrl}
                        onChange={(e) => {
                          setFormData({ ...formData, officialUrl: e.target.value });
                          clearFieldError('officialUrl');
                        }}
                        className={inputClass(Boolean(errors.officialUrl))}
                      />
                      {errors.officialUrl && (
                        <p className="mt-1 text-xs text-[#99342C]">{errors.officialUrl}</p>
                      )}
                    </div>
                  )}

                  <div>
                    <label htmlFor="message" className="mb-1.5 block text-xs font-semibold text-[#354B3B]">
                      {formData.type === 'submit'
                        ? 'Specialty, Famous For, or Category Details *'
                        : formData.type === 'report'
                          ? 'Description of Issue / Expiry *'
                          : 'Your Message *'}
                    </label>
                    <textarea
                      id="message"
                      rows={4}
                      placeholder={
                        formData.type === 'submit'
                          ? 'e.g. Product company hiring software engineers across Bengaluru and remote...'
                          : 'Provide details to assist our review...'
                      }
                      value={formData.message}
                      onChange={(e) => {
                        setFormData({ ...formData, message: e.target.value });
                        clearFieldError('message');
                      }}
                      className={`of-input w-full p-3.5 text-sm placeholder:text-[#74796F] ${
                        errors.message ? '!border-[#99342C]' : ''
                      }`}
                    />
                    {errors.message && <p className="mt-1 text-xs text-[#99342C]">{errors.message}</p>}
                  </div>
                </>
              )}

              {serverError && (
                <div className="rounded-xl border border-[#E2A29C] bg-[#FCEAE8] p-3.5 text-xs text-[#99342C] flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">{serverError}</p>
                </div>
              )}

              <div className="border-t border-[#E4E7D4] pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-sage-primary flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-2.5 text-sm disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Submitting to Review Queue...</span>
                    </>
                  ) : (
                    <span>
                      {formData.type === 'active_opportunity'
                        ? 'Queue Active Opportunity for Review'
                        : formData.type === 'submit'
                          ? 'Submit Career Page for Verification'
                          : 'Submit for Review'}
                    </span>
                  )}
                </button>
                <p className="mt-2 text-center text-xs text-[#585E53]">
                  Submissions stay Pending in Google Sheets until manually approved.
                </p>
              </div>
            </form>
          )}
        </div>

        {/* Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="of-surface p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#567254]" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-[#354B3B]">Review &amp; Publishing Standard</h3>
            </div>
            <p className="mt-2 text-xs text-[#585E53] leading-relaxed">
              Every opportunity goes through manual source review in Google Sheets before publication. Undisclosed stipends and unknown start dates remain explicitly marked rather than estimated.
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-[#354B3B]">
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-[#567254] shrink-0" aria-hidden="true" />
                <span>Separate announcement &amp; apply URLs</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-[#567254] shrink-0" aria-hidden="true" />
                <span>Auto-expires after closing date (IST)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-[#567254] shrink-0" aria-hidden="true" />
                <span>Always ₹0 — direct employer portals</span>
              </li>
            </ul>
          </div>

          <div className="of-surface p-5">
            <div className="flex items-center gap-2">
              <Github className="h-4 w-4 text-[#567254]" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-[#354B3B]">Open Source Repository</h3>
            </div>
            <p className="mt-2 text-xs text-[#585E53] leading-relaxed">
              Report broken company links or open a pull request directly in our GitHub repository.
            </p>
            <a
              href="https://github.com/uttam4439/UttamKumar.com/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-tertiary mt-3 inline-flex items-center gap-1.5 text-xs"
            >
              <span>Visit GitHub Repository</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="of-surface p-5">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#567254]" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-[#354B3B]">Direct Contact</h3>
            </div>
            <p className="mt-2 text-xs text-[#585E53] leading-relaxed">
              For platform inquiries or verification updates:
            </p>
            <div className="mt-2 text-xs font-semibold text-[#354B3B]">
              <a href="mailto:rajuttam4439@gmail.com" className="btn-tertiary">
                rajuttam4439@gmail.com
              </a>
            </div>
          </div>
        </aside>
      </div>
    </PageContainer>
  );
}

export default Contact;
