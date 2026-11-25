import { useEffect } from 'react';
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
  Layout,
  Megaphone,
  Server,
  Shield,
  Smartphone,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import type { ElementType } from 'react';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { CAREER_CATEGORIES, type CanonicalCareerCategory } from '../types/company';
import { getCategoryCounts } from '../utils/companyFilters';

const CATEGORY_META: Record<
  CanonicalCareerCategory,
  { icon: ElementType; description: string; highlights: string[]; motto: string }
> = {
  'Software Development': {
    icon: Code2,
    motto: 'ENGINEER THE FOUNDATION',
    description: 'Enterprise backend, distributed systems, full-stack architectures, and core software engineering.',
    highlights: ['Go', 'TypeScript', 'Java', 'Python', 'C++'],
  },
  'Mobile Application Development': {
    icon: Smartphone,
    motto: 'BUILD THE MOBILE FUTURE',
    description: 'Cross-platform and native smartphone application engineering across iOS, Android, and mobile platforms.',
    highlights: ['Swift', 'Kotlin', 'React Native', 'Flutter', 'Mobile Architecture'],
  },
  'Web Development': {
    icon: Globe,
    motto: 'EXPAND THE BROWSER FRONTIER',
    description: 'High-performance web applications, responsive user interfaces, modern frameworks, and web standards.',
    highlights: ['React', 'Next.js', 'TypeScript', 'Node.js', 'Tailwind'],
  },
  'Backend Development': {
    icon: Server,
    motto: 'POWER THE CORE LOGIC',
    description: 'Scalable APIs, database architectures, microservices, transactional engines, and distributed server systems.',
    highlights: ['Node.js', 'Python', 'PostgreSQL', 'Microservices', 'GraphQL'],
  },
  'Frontend Development': {
    icon: Layout,
    motto: 'CRAFT SEAMLESS INTERFACES',
    description: 'Design system implementation, client-side state architecture, modern JavaScript/TypeScript, and UX fluidity.',
    highlights: ['React', 'Vue', 'TypeScript', 'Design Systems', 'Performance'],
  },
  'UI/UX Design': {
    icon: Sparkles,
    motto: 'DESIGN WITH INTENTION',
    description: 'User experience research, wireframing, high-fidelity prototypes, and cohesive component design systems.',
    highlights: ['Figma', 'Design Systems', 'WCAG A11y', 'User Research'],
  },
  'Data Science': {
    icon: Database,
    motto: 'UNCOVER DEEP SIGNALS',
    description: 'Big data pipelines, statistical modeling, business intelligence, predictive cohort analytics, and data warehousing.',
    highlights: ['SQL', 'Python / Pandas', 'Tableau', 'BigQuery', 'ETL'],
  },
  'Artificial Intelligence': {
    icon: Brain,
    motto: 'TRAIN NEXT-GEN INTELLIGENCE',
    description: 'Generative AI applications, large language models, retrieval augmented generation, and cognitive systems.',
    highlights: ['PyTorch', 'LLMs', 'Transformers', 'NLP', 'Vector DBs'],
  },
  'Machine Learning': {
    icon: Cpu,
    motto: 'ALGORITHMS AT SCALE',
    description: 'Production model training, feature engineering, computer vision, MLOps, and algorithmic prediction engines.',
    highlights: ['TensorFlow', 'Scikit-Learn', 'MLOps', 'Computer Vision'],
  },
  Cybersecurity: {
    icon: Shield,
    motto: 'GUARD THE DIGITAL FORTRESS',
    description: 'Threat detection, penetration testing, cryptography, network security, and compliance defense.',
    highlights: ['Zero Trust', 'SOC', 'Pen Testing', 'Cloud Security'],
  },
  'Cloud Computing': {
    icon: Cloud,
    motto: 'SCALE AT THE EDGE',
    description: 'Global cloud infrastructure, serverless architectures, storage backends, and multi-cloud resilience.',
    highlights: ['AWS', 'Google Cloud', 'Azure', 'Terraform', 'Serverless'],
  },
  DevOps: {
    icon: GitBranch,
    motto: 'CONTINUOUS AUTOMATION',
    description: 'CI/CD delivery pipelines, container orchestration, infrastructure as code, and site reliability engineering.',
    highlights: ['Kubernetes', 'Docker', 'GitHub Actions', 'ArgoCD', 'Monitoring'],
  },
  'Quality Assurance': {
    icon: Bug,
    motto: 'COMMAND TOTAL CONFIDENCE',
    description: 'Automated regression test suites, manual verification, API contract testing, and quality control.',
    highlights: ['Playwright', 'Selenium', 'Postman', 'Test Automation'],
  },
  'Product Management': {
    icon: Kanban,
    motto: 'CHART THE ROADMAP',
    description: 'Product roadmap strategy, customer problem discovery, sprint delivery, and feature analytics.',
    highlights: ['Roadmapping', 'Agile / Scrum', 'Metrics', 'Strategy'],
  },
  'Business & Management': {
    icon: Briefcase,
    motto: 'LEAD ORGANIZATIONAL CRAFT',
    description: 'Corporate strategy, operations coordination, project management, and business leadership.',
    highlights: ['Project Management', 'Agile', 'Operations', 'KPIs'],
  },
  Finance: {
    icon: Landmark,
    motto: 'CAPITAL & RISK ARCHITECTURE',
    description: 'FinTech systems, quantitative analysis, financial modeling, accounting operations, and treasury engineering.',
    highlights: ['FinTech', 'Financial Modeling', 'Risk Analysis', 'Payments'],
  },
  Marketing: {
    icon: Megaphone,
    motto: 'AMPLIFY GLOBAL REACH',
    description: 'Search engine optimization, performance marketing, content strategy, brand growth, and developer advocacy.',
    highlights: ['SEO', 'Growth', 'Content Marketing', 'Analytics'],
  },
  'Human Resources': {
    icon: Users,
    motto: 'EMPOWER EXTRAORDINARY TEAMS',
    description: 'Talent acquisition, employee experience, people operations, and workplace culture.',
    highlights: ['Technical Recruiting', 'Talent Ops', 'People Partnering'],
  },
  Engineering: {
    icon: Wrench,
    motto: 'HARDWARE & SYSTEMS EXCELLENCE',
    description: 'Embedded systems, IoT, mechanical & electrical engineering, industrial automation, and robotics.',
    highlights: ['Embedded C', 'IoT', 'Hardware Systems', 'Robotics'],
  },
  Internships: {
    icon: GraduationCap,
    motto: 'IGNITE YOUR PROFESSIONAL JOURNEY',
    description: 'Undergraduate, graduate, and pre-final year student internships with top tech companies.',
    highlights: ['Summer Internships', 'Fall Co-ops', 'Mentorship', 'Students'],
  },
};

export function Categories() {
  useEffect(() => {
    document.title = 'Career Categories (20 Fields) — Opportunity Finder';
  }, []);

  const counts = getCategoryCounts(ALL_COMPANIES);

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-8">
      {/* Editorial Header */}
      <div className="border-b border-[#2B2E27] pb-8">
        <span className="editorial-tag text-[#85877D]">
          DISCIPLINE ATLAS // 20 VERIFIED FIELDS
        </span>
        <h1 className="mt-2 font-display text-2xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-[#F1F0E9]">
          CAREER CATEGORIES.
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[#B1B3A9] max-w-2xl">
          Browse verified organizations organized into 20 functional domains and specialized industry crafts.
        </p>
      </div>

      {/* Grid */}
      <div className="mt-8 sm:mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {CAREER_CATEGORIES.map((category) => {
          const meta = CATEGORY_META[category];
          const Icon = meta.icon;
          const count = counts[category] ?? 0;

          return (
            <Link
              key={category}
              to={`/companies?category=${encodeURIComponent(category)}`}
              className="group flex flex-col justify-between rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-6 lg:p-7 transition-all duration-200 hover:-translate-y-1 hover:border-[#85877D] hover:shadow-xl"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-[#111310] border border-[#2B2E27] text-[#C7FF43]">
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-bold text-[#C7FF43]">
                    {count} {count === 1 ? 'Company' : 'Companies'}
                  </span>
                </div>

                <span className="font-mono text-[10px] text-[#85877D] block mt-5 uppercase tracking-wider">
                  {meta.motto}
                </span>

                <h2 className="mt-1 font-display text-base sm:text-lg font-bold text-[#F1F0E9] uppercase group-hover:text-[#C7FF43] transition-colors">
                  {category}
                </h2>

                <p className="mt-2 text-xs leading-relaxed text-[#B1B3A9]">
                  {meta.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {meta.highlights.map((h) => (
                    <span
                      key={h}
                      className="rounded-sm border border-[#2B2E27] bg-[#111310] px-2 py-0.5 font-mono text-[10px] text-[#85877D]"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[#2B2E27] pt-4 font-mono text-xs font-bold text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors">
                <span>VIEW DIRECTORY</span>
                <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
