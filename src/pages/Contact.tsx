import { useEffect, useState } from 'react';
import { useLocation, useSearchParams, Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Github,
  Loader2,
  Mail,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { isValidHttpUrl } from '../utils/jobValidation';
import { submitOpportunity, type SubmissionResponse } from '../services/submissionService';
import { SelectDropdown } from '../components/SelectDropdown';
import { buildStaticPageSeoData } from '../utils/seoMetadata';
import { usePageSeo } from '../hooks/usePageSeo';
import seoRoutes from '../data/seoRoutes.json';

type SubmissionType = 'submit' | 'report' | 'feedback';

interface ContactLocationState {
  type?: SubmissionType;
  companyName?: string;
  officialUrl?: string;
}

interface FormData {
  fullName: string;
  email: string;
  type: SubmissionType;
  companyName: string;
  officialUrl: string;
  message: string;
}

const INITIAL_FORM: FormData = {
  fullName: '',
  email: '',
  type: 'submit',
  companyName: '',
  officialUrl: '',
  message: '',
};

export function Contact() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [formData, setFormData] = useState<FormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<SubmissionResponse | null>(null);

  const hasQueryParams = Boolean(location.search);

  usePageSeo(
    buildStaticPageSeoData({
      path: '/contact',
      name: 'Contact & Submit Opportunity',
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
        typeParam === 'submit' || typeParam === 'report' || typeParam === 'feedback'
          ? typeParam
          : prev.type,
      companyName: companyParam ?? prev.companyName,
      officialUrl: urlParam ?? prev.officialUrl,
    }));
  }, [searchParams, location.state]);

  const validate = (): boolean => {
    const errs: Partial<Record<keyof FormData, string>> = {};

    if (!formData.email.trim()) {
      errs.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Please provide a valid email address.';
    }

    if (!formData.companyName.trim()) {
      errs.companyName =
        formData.type === 'feedback'
          ? 'Subject / Topic is required.'
          : 'Company name is required.';
    }

    if (formData.type === 'submit' || formData.type === 'report') {
      if (!formData.officialUrl.trim()) {
        errs.officialUrl = 'Official careers or application URL is required.';
      } else if (!isValidHttpUrl(formData.officialUrl.trim())) {
        errs.officialUrl = 'Please provide a valid HTTPS URL (e.g., https://company.com/careers).';
      }
    }

    if (!formData.message.trim()) {
      errs.message = 'Please provide a brief message or description.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return; // Prevent duplicate clicks
    if (!validate()) return;

    setServerError(null);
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
        setServerError(null);
      } else {
        // Preserve entered form data and surface human-readable error
        setServerError(
          result.error?.message ||
            'Submission could not be completed. Please check your connection and retry.'
        );
      }
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred. Please try again.'
      );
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

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#292D29]">
      {/* Header */}
      <div className="border-b border-[#C9D0B6] pb-6 sm:pb-8">
        <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
          Community &amp; Directory Verification
        </span>
        <h1 className="mt-2 font-display text-[clamp(1.5rem,4.2vw,2.5rem)] font-bold tracking-tight text-[#344B38] leading-[1.15] text-balance">
          Submit an Opportunity or Feedback
        </h1>
        <p className="mt-2 text-[13.5px] sm:text-sm text-[#585E53] max-w-[58ch] leading-relaxed text-pretty">
          Help us maintain a clean, verified directory of official company career pages. Every submission is manually audited before publication.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Form / Success View (8 cols) */}
        <div className="lg:col-span-8 min-w-0">
          {isSubmitted ? (
            <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-6 sm:p-8 shadow-xs">
              <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#344B38] text-[#F7F7EF]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <span className="editorial-tag text-[#567254] block mt-5 normal-case tracking-normal font-semibold">
                Submission Received
              </span>
              <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#344B38]">
                Thank You for Your Submission
              </h2>
              <p className="mt-3 text-xs sm:text-sm text-[#585E53] leading-relaxed">
                We have received your {formData.type === 'submit' ? 'opportunity submission' : formData.type === 'report' ? 'correction report' : 'feedback'}. Our team will review the official careers page and verify company credentials before updating the directory.
              </p>

              <div className="mt-6 rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-4 text-xs font-mono text-[#585E53]">
                {submissionResult?.submissionId && (
                  <p className="mb-2">
                    <strong className="text-[#344B38]">Submission ID:</strong>{' '}
                    <span className="text-[#2F6B3F] font-bold">{submissionResult.submissionId}</span>
                  </p>
                )}
                {submissionResult?.persisted === 'google_sheets' && (
                  <p className="mb-2 text-[11px] text-[#2F6B3F] flex items-center gap-1.5 font-bold">
                    <Check className="h-3.5 w-3.5 text-[#2F6B3F] shrink-0" />
                    <span>Synchronized with Google Spreadsheet (Pending Verification)</span>
                  </p>
                )}
                <p><strong className="text-[#344B38]">Subject:</strong> {formData.companyName}</p>
                {formData.officialUrl && (
                  <p className="mt-1 truncate"><strong className="text-[#344B38]">URL:</strong> {formData.officialUrl}</p>
                )}
                <p className="mt-1"><strong className="text-[#344B38]">Contact:</strong> {formData.email}</p>
              </div>

              <div className="mt-8 flex flex-col sm:flex-row flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm border border-[#A9B99B] bg-[#EEF1DF] px-4 py-2.5 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Submit Another</span>
                </button>
                <Link
                  to="/companies"
                  className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm px-5 py-2.5 font-mono text-xs font-bold uppercase"
                >
                  <span>Explore Directory</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-7 shadow-xs"
            >
              <h2 className="font-display text-lg font-bold text-[#344B38] border-b border-[#DDE2CB] pb-4">
                Submission Details
              </h2>

              <div className="mt-5 space-y-4">
                {/* Submission Type */}
                <div>
                  <label htmlFor="submissionType" className="block font-mono text-xs font-bold text-[#344B38] uppercase mb-1.5">
                    Type of Submission <span className="text-[#567254]">*</span>
                  </label>
                  <SelectDropdown
                    id="submissionType"
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as SubmissionType })}
                    selectClassName="h-11 bg-[#EEF1DF]/60 !pr-10"
                  >
                    <option value="submit">Submit Career Page / Opportunity</option>
                    <option value="report">Report Expired Listing / Broken Link</option>
                    <option value="feedback">General Feedback / Question</option>
                  </SelectDropdown>
                </div>

                {/* Full Name & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="fullName" className="block font-mono text-xs font-bold text-[#344B38] uppercase mb-1.5">
                      Your Name <span className="text-[#585E53] text-[10px]">(Optional)</span>
                    </label>
                    <input
                      id="fullName"
                      type="text"
                      placeholder="e.g. Rahul Sharma"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="h-11 w-full rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/60 px-3 font-mono text-xs text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="email" className="block font-mono text-xs font-bold text-[#344B38] uppercase mb-1.5">
                      Email Address <span className="text-[#567254]">*</span>
                    </label>
                    <input
                      id="email"
                      type="email"
                      placeholder="you@domain.com"
                      value={formData.email}
                      onChange={(e) => {
                        setFormData({ ...formData, email: e.target.value });
                        if (errors.email) setErrors({ ...errors, email: undefined });
                        if (serverError) setServerError(null);
                      }}
                      className={`h-11 w-full rounded-sm border ${
                        errors.email ? 'border-[#99342C]' : 'border-[#C9D0B6]'
                      } bg-[#EEF1DF]/60 px-3 font-mono text-xs text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none`}
                    />
                    {errors.email && (
                      <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-[#99342C]">
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        <span>{errors.email}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Company Name or Subject */}
                <div>
                  <label htmlFor="companyName" className="block font-mono text-xs font-bold text-[#344B38] uppercase mb-1.5">
                    {formData.type === 'feedback' ? 'Subject / Topic' : 'Company Name'}{' '}
                    <span className="text-[#567254]">*</span>
                  </label>
                  <input
                    id="companyName"
                    type="text"
                    placeholder={formData.type === 'feedback' ? 'e.g. Suggestion for search filters' : 'e.g. Infosys, Razorpay, Google'}
                    value={formData.companyName}
                    onChange={(e) => {
                      setFormData({ ...formData, companyName: e.target.value });
                      if (errors.companyName) setErrors({ ...errors, companyName: undefined });
                      if (serverError) setServerError(null);
                    }}
                    className={`h-11 w-full rounded-sm border ${
                      errors.companyName ? 'border-[#99342C]' : 'border-[#C9D0B6]'
                    } bg-[#EEF1DF]/60 px-3 font-mono text-xs text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none`}
                  />
                  {errors.companyName && (
                    <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-[#99342C]">
                      <AlertCircle className="h-3 w-3 shrink-0" />
                      <span>{errors.companyName}</span>
                    </p>
                  )}
                </div>

                {/* Official Career URL */}
                {formData.type !== 'feedback' && (
                  <div>
                    <label htmlFor="officialUrl" className="block font-mono text-xs font-bold text-[#344B38] uppercase mb-1.5">
                      Official Career Portal / Vacancy URL <span className="text-[#567254]">*</span>
                    </label>
                    <input
                      id="officialUrl"
                      type="url"
                      placeholder="https://company.com/careers"
                      value={formData.officialUrl}
                      onChange={(e) => {
                        setFormData({ ...formData, officialUrl: e.target.value });
                        if (errors.officialUrl) setErrors({ ...errors, officialUrl: undefined });
                        if (serverError) setServerError(null);
                      }}
                      className={`h-11 w-full rounded-sm border ${
                        errors.officialUrl ? 'border-[#99342C]' : 'border-[#C9D0B6]'
                      } bg-[#EEF1DF]/60 px-3 font-mono text-xs text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none`}
                    />
                    {errors.officialUrl && (
                      <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-[#99342C]">
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        <span>{errors.officialUrl}</span>
                      </p>
                    )}
                  </div>
                )}

                {/* Message */}
                <div>
                  <label htmlFor="message" className="block font-mono text-xs font-bold text-[#344B38] uppercase mb-1.5">
                    {formData.type === 'submit'
                      ? 'Specialty, Famous For, or Category Details'
                      : formData.type === 'report'
                      ? 'Description of Issue / Broken Link'
                      : 'Your Message'}{' '}
                    <span className="text-[#567254]">*</span>
                  </label>
                  <textarea
                    id="message"
                    rows={4}
                    placeholder="Provide relevant details or context to assist our verification..."
                    value={formData.message}
                    onChange={(e) => {
                      setFormData({ ...formData, message: e.target.value });
                      if (errors.message) setErrors({ ...errors, message: undefined });
                      if (serverError) setServerError(null);
                    }}
                    className={`w-full rounded-sm border ${
                      errors.message ? 'border-[#99342C]' : 'border-[#C9D0B6]'
                    } bg-[#EEF1DF]/60 p-3 font-mono text-xs text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none`}
                  />
                  {errors.message && (
                    <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-[#99342C]">
                      <AlertCircle className="h-3 w-3 shrink-0" />
                      <span>{errors.message}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Server Error Alert */}
              {serverError && (
                <div className="mt-5 rounded-sm border border-[#E2A29C] bg-[#FCEAE8] p-3.5 text-xs font-mono text-[#99342C] flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#99342C] mt-0.5" />
                  <div className="flex-1">
                    <p className="font-bold">Submission Notice</p>
                    <p className="mt-0.5 leading-relaxed">{serverError}</p>
                  </div>
                </div>
              )}

              {/* Submit CTA */}
              <div className="mt-6 border-t border-[#DDE2CB] pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-sage-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm px-4 py-3 font-mono text-xs font-bold disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                      <span>Submitting for Verification...</span>
                    </>
                  ) : (
                    <>
                      <PlusCircle className="h-4 w-4 shrink-0" />
                      <span>Submit for Verification</span>
                    </>
                  )}
                </button>
                <p className="mt-2 text-center font-mono text-[10px] text-[#585E53]">
                  All submissions are manually verified before public directory inclusion.
                </p>
              </div>
            </form>
          )}
        </div>

        {/* Right Info & Direct Channels (4 cols) */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Curation Principles Card */}
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#567254]" />
              <h3 className="editorial-tag text-[#344B38] normal-case tracking-normal font-semibold">Our Verification Policy</h3>
            </div>
            <p className="mt-2 text-xs text-[#585E53] leading-relaxed">
              Opportunity Finder only publishes direct links to authentic corporate careers portals. We never list third-party agency intermediaries, application fee gates, or unofficial forms.
            </p>
            <ul className="mt-3 space-y-1.5 font-mono text-[11px] text-[#344B38]">
              <li className="flex items-center gap-2">
                <Check className="h-3 w-3 text-[#567254] shrink-0" />
                <span>Zero candidate resume harvesting</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3 w-3 text-[#567254] shrink-0" />
                <span>Direct apply on official domains</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3 w-3 text-[#567254] shrink-0" />
                <span>Always ₹0 to get a job</span>
              </li>
            </ul>
          </div>

          {/* GitHub Issues Alternative */}
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <Github className="h-4 w-4 text-[#567254]" />
              <h3 className="editorial-tag text-[#344B38] normal-case tracking-normal font-semibold">Open Source Community</h3>
            </div>
            <p className="mt-2 text-xs text-[#585E53] leading-relaxed">
              Prefer contributing via open-source? Open a pull request or file an issue directly in our GitHub repository to suggest companies or report broken links.
            </p>
            <a
              href="https://github.com/uttam4439/UttamKumar.com/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#344B38] hover:underline"
            >
              <span>Visit GitHub Repository</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Direct Contact */}
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#567254]" />
              <h3 className="editorial-tag text-[#344B38] normal-case tracking-normal font-semibold">Direct Inquiries</h3>
            </div>
            <p className="mt-2 text-xs text-[#585E53] leading-relaxed">
              For platform inquiries, partnership suggestions, or creator collaborations:
            </p>
            <div className="mt-3 font-mono text-xs font-semibold text-[#344B38]">
              <a href="mailto:rajuttam4439@gmail.com" className="hover:underline">
                rajuttam4439@gmail.com
              </a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
export default Contact;
