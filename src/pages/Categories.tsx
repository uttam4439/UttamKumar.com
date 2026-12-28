import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Brain,
  Briefcase,
  Bug,
  Cloud,
  Code2,
  Cpu,
  Database,
  GitBranch,
  Globe,
  GraduationCap,
  Kanban,
  Landmark,
  Layers,
  Megaphone,
  Server,
  Shield,
  Smartphone,
  Users,
  Wrench,
} from 'lucide-react';
import type { ElementType } from 'react';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { getPublishedCategoryPages } from '../data/categoryPages';
import { CAREER_CATEGORIES, type CanonicalCareerCategory } from '../types/company';
import { getCategoryCounts } from '../utils/companyFilters';
import { buildCategoriesIndexSeoData } from '../utils/seoMetadata';
import { usePageSeo } from '../hooks/usePageSeo';

const CATEGORY_TO_SEO_SLUG: Partial<Record<CanonicalCareerCategory, string>> = {
  'Software Development': 'software-companies',
  'Backend Development': 'java-developer',
  'Mobile Application Development': 'mobile-development',
  'Web Development': 'web-development',
  'UI/UX Design': 'design',
  'Data Science': 'data-science',
  'Artificial Intelligence': 'ai-machine-learning',
  'Machine Learning': 'ai-machine-learning',
  Cybersecurity: 'cybersecurity',
  'Cloud Computing': 'cloud-devops',
  DevOps: 'cloud-devops',
  'Quality Assurance': 'quality-assurance',
  'Product Management': 'product-management',
  Finance: 'finance',
  Internships: 'internships',
};

const CATEGORY_META: Record<
  CanonicalCareerCategory,
  { icon: ElementType; description: string; highlights: string[]; motto: string }
> = {
  'Software Development': {
    icon: Code2,
    motto: 'Engineering the Foundation',
    description: 'Enterprise backend, distributed systems, full-stack architectures, and core software engineering.',
    highlights: ['Go', 'TypeScript', 'Java', 'Python', 'C++'],
  },
  'Mobile Application Development': {
    icon: Smartphone,
    motto: 'Building the Mobile Future',
    description: 'Cross-platform and native smartphone application engineering across iOS, Android, and mobile platforms.',
    highlights: ['Swift', 'Kotlin', 'React Native', 'Flutter', 'Mobile Architecture'],
  },
  'Web Development': {
    icon: Globe,
    motto: 'Expanding the Web Frontier',
    description: 'High-performance web applications, responsive user interfaces, modern frameworks, and web standards.',
    highlights: ['React', 'Next.js', 'TypeScript', 'Node.js', 'Tailwind'],
  },
  'Backend Development': {
    icon: Server,
    motto: 'Powering the Core Logic',
    description: 'Scalable APIs, database architectures, microservices, transactional engines, and distributed server systems.',
    highlights: ['Node.js', 'Python', 'PostgreSQL', 'Microservices', 'GraphQL'],
  },
  'Frontend Development': {
    icon: Layers,
    motto: 'Crafting Seamless Interfaces',
    description: 'Design system implementation, client-side state architecture, modern JavaScript/TypeScript, and UX fluidity.',
    highlights: ['React', 'Vue', 'TypeScript', 'Design Systems', 'Performance'],
  },
  'UI/UX Design': {
    icon: Layers,
    motto: 'Designing with Intention',
    description: 'User experience research, wireframing, high-fidelity prototypes, and cohesive component design systems.',
    highlights: ['Figma', 'Design Systems', 'WCAG A11y', 'User Research'],
  },
  'Data Science': {
    icon: Database,
    motto: 'Uncovering Deep Signals',
    description: 'Big data pipelines, statistical modeling, business intelligence, predictive cohort analytics, and data warehousing.',
    highlights: ['SQL', 'Python / Pandas', 'Tableau', 'BigQuery', 'ETL'],
  },
  'Artificial Intelligence': {
    icon: Brain,
    motto: 'Training Next-Gen Intelligence',
    description: 'Generative AI applications, large language models, retrieval augmented generation, and cognitive systems.',
    highlights: ['PyTorch', 'LLMs', 'Transformers', 'NLP', 'Vector DBs'],
  },
  'Machine Learning': {
    icon: Cpu,
    motto: 'Algorithms at Scale',
    description: 'Production model training, feature engineering, computer vision, MLOps, and algorithmic prediction engines.',
    highlights: ['TensorFlow', 'Scikit-Learn', 'MLOps', 'Computer Vision'],
  },
  Cybersecurity: {
    icon: Shield,
    motto: 'Guarding the Digital Fortress',
    description: 'Threat detection, penetration testing, cryptography, network security, and compliance defense.',
    highlights: ['Zero Trust', 'SOC', 'Pen Testing', 'Cloud Security'],
  },
  'Cloud Computing': {
    icon: Cloud,
    motto: 'Scaling at the Edge',
    description: 'Global cloud infrastructure, serverless architectures, storage backends, and multi-cloud resilience.',
    highlights: ['AWS', 'Google Cloud', 'Azure', 'Terraform', 'Serverless'],
  },
  DevOps: {
    icon: GitBranch,
    motto: 'Continuous Automation',
    description: 'CI/CD delivery pipelines, container orchestration, infrastructure as code, and site reliability engineering.',
    highlights: ['Kubernetes', 'Docker', 'GitHub Actions', 'ArgoCD', 'Monitoring'],
  },
  'Quality Assurance': {
    icon: Bug,
    motto: 'Commanding Total Confidence',
    description: 'Automated regression test suites, manual verification, API contract testing, and quality control.',
    highlights: ['Playwright', 'Selenium', 'Postman', 'Test Automation'],
  },
  'Product Management': {
    icon: Kanban,
    motto: 'Charting the Roadmap',
    description: 'Product roadmap strategy, customer problem discovery, sprint delivery, and feature analytics.',
    highlights: ['Roadmapping', 'Agile / Scrum', 'Metrics', 'Strategy'],
  },
  'Business & Management': {
    icon: Briefcase,
    motto: 'Leading Organizational Craft',
    description: 'Corporate strategy, operations coordination, project management, and business leadership.',
    highlights: ['Project Management', 'Agile', 'Operations', 'KPIs'],
  },
  Finance: {
    icon: Landmark,
    motto: 'Capital & Financial Architecture',
    description: 'FinTech systems, quantitative analysis, financial modeling, accounting operations, and treasury engineering.',
    highlights: ['FinTech', 'Financial Modeling', 'Risk Analysis', 'Payments'],
  },
  Marketing: {
    icon: Megaphone,
    motto: 'Amplifying Global Reach',
    description: 'Search engine optimization, performance marketing, content strategy, brand growth, and developer advocacy.',
    highlights: ['SEO', 'Growth', 'Content Marketing', 'Analytics'],
  },
  'Human Resources': {
    icon: Users,
    motto: 'Empowering Extraordinary Teams',
    description: 'Talent acquisition, employee experience, people operations, and workplace culture.',
    highlights: ['Technical Recruiting', 'Talent Ops', 'People Partnering'],
  },
  Engineering: {
    icon: Wrench,
    motto: 'Hardware & Systems Excellence',
    description: 'Embedded systems, IoT, mechanical & electrical engineering, industrial automation, and robotics.',
    highlights: ['Embedded C', 'IoT', 'Hardware Systems', 'Robotics'],
  },
  Internships: {
    icon: GraduationCap,
    motto: 'Igniting Your Professional Journey',
    description: 'Undergraduate, graduate, and pre-final year student internships with top tech companies.',
    highlights: ['Summer Internships', 'Fall Co-ops', 'Mentorship', 'Students'],
  },
};

export function Categories() {
  const counts = getCategoryCounts(ALL_COMPANIES);
  const publishedHubs = getPublishedCategoryPages(ALL_COMPANIES);
  const categoriesSeo = buildCategoriesIndexSeoData(publishedHubs);

  usePageSeo(categoriesSeo);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#292D29]">
      {/* Editorial Header */}
      <div className="border-b border-[#C9D0B6] pb-8">
        <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
          Curated Employer Hubs &amp; Career Disciplines
        </span>
        <h1 className="mt-2 font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#344B38]">
          Career Categories
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[#585E53] max-w-2xl">
          Browse verified company career portals organized by specialized engineering, design, startup, finance, internship, and remote-friendly sectors.
        </p>
      </div>

      {/* Dedicated Curated Category Hubs (Crawlable SEO Pages) */}
      <section className="mt-8 border-b border-[#C9D0B6] pb-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#344B38]">
            Featured Discovery Hubs ({publishedHubs.length})
          </h2>
          <span className="font-mono text-xs text-[#585E53]">
            Direct verified portals • Zero intermediaries
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {publishedHubs.map((hub) => (
            <Link
              key={hub.slug}
              to={`/categories/${hub.slug}`}
              className="editorial-hover-card group flex flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 hover:border-[#789575]"
            >
              <div>
                <span className="font-mono text-[10px] font-bold text-[#567254] block">
                  {hub.companyCount} Verified Portals
                </span>
                <h3 className="mt-1.5 font-display text-base font-bold text-[#344B38] group-hover:text-[#27392A] transition-colors">
                  {hub.name}
                </h3>
                <p className="mt-1 text-xs text-[#585E53] line-clamp-2 leading-relaxed">
                  {hub.tagline}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#DDE2CB] pt-3 font-mono text-[11px] font-bold text-[#344B38] group-hover:text-[#567254]">
                <span>Explore Portals</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* All 20 Functional Career Disciplines */}
      <section className="mt-8 sm:mt-10">
        <h2 className="font-display text-lg sm:text-xl font-bold text-[#344B38] mb-5">
          All Functional Disciplines ({CAREER_CATEGORIES.length})
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {CAREER_CATEGORIES.map((category) => {
            const meta = CATEGORY_META[category];
            const Icon = meta.icon;
            const count = counts[category] ?? 0;
            const mappedSlug = CATEGORY_TO_SEO_SLUG[category];
            const targetTo = mappedSlug
              ? `/categories/${mappedSlug}`
              : `/companies?category=${encodeURIComponent(category)}`;

            return (
              <Link
                key={category}
                to={targetTo}
                className="editorial-hover-card group flex flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 hover:border-[#789575]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-[#E5E8CE] border border-[#A9B99B] text-[#344B38]">
                      <Icon className="h-5 w-5 shrink-0 text-[#567254]" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-bold text-[#567254]">
                      {count} {count === 1 ? 'Company' : 'Companies'}
                    </span>
                  </div>

                  <span className="font-mono text-[10px] text-[#777D72] block mt-5">
                    {meta.motto}
                  </span>

                  <h3 className="mt-1 font-display text-base sm:text-lg font-bold text-[#344B38] group-hover:text-[#27392A] transition-colors">
                    {category}
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-[#585E53]">
                    {meta.description}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {meta.highlights.map((h) => (
                      <span
                        key={h}
                        className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] text-[#344B38]"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[#DDE2CB] pt-4 font-mono text-xs font-bold text-[#344B38] group-hover:text-[#567254] transition-colors">
                  <span>View Directory</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
