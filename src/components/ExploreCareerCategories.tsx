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
  Film,
  Globe,
  GraduationCap,
  Kanban,
  Megaphone,
  Palette,
  Shield,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import type { ElementType } from 'react';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { getCategoryCounts } from '../utils/companyFilters';

interface CategoryTileConfig {
  name: string;
  queryParam: string;
  icon: ElementType;
  description: string;
  tag: string;
  accent: 'lime' | 'lavender' | 'sky' | 'orange' | 'charcoal' | 'standard';
  colSpan?: string;
}

const CATEGORY_TILES: CategoryTileConfig[] = [
  {
    name: 'Software Development',
    queryParam: 'Software Development',
    icon: Code2,
    description: 'Distributed backend systems, enterprise software, and core engineering architecture.',
    tag: 'CORE DISCIPLINE',
    accent: 'charcoal',
    colSpan: 'md:col-span-2 lg:col-span-2',
  },
  {
    name: 'iOS Development',
    queryParam: 'iOS Development',
    icon: Smartphone,
    description: 'Swift, SwiftUI, Xcode & Apple ecosystem architectures.',
    tag: 'NATIVE MOBILE',
    accent: 'lime',
  },
  {
    name: 'Android Development',
    queryParam: 'Android Development',
    icon: Cpu,
    description: 'Kotlin, Jetpack Compose, Coroutines & Android SDK.',
    tag: 'MOBILE OS',
    accent: 'standard',
  },
  {
    name: 'Web Development',
    queryParam: 'Web Development',
    icon: Globe,
    description: 'Frontend engineering, performant modern frameworks, and responsive web platforms.',
    tag: 'FRONTEND & FULLSTACK',
    accent: 'sky',
  },
  {
    name: 'Mobile Application Development',
    queryParam: 'Mobile Application Development',
    icon: Smartphone,
    description: 'Cross-platform and native smartphone solutions for global mobile audiences.',
    tag: 'MOBILE APPS',
    accent: 'standard',
  },
  {
    name: 'AI & Machine Learning',
    queryParam: 'Artificial Intelligence & Machine Learning',
    icon: Brain,
    description: 'Deep neural networks, LLM integrations, PyTorch, and intelligent agent frameworks.',
    tag: 'INTELLIGENCE',
    accent: 'lavender',
  },
  {
    name: 'UI/UX Design',
    queryParam: 'UI/UX Design',
    icon: Sparkles,
    description: 'Design systems in Figma, accessibility (WCAG), and modern digital product UX.',
    tag: 'PRODUCT DESIGN',
    accent: 'orange',
  },
  {
    name: 'Data Science & Analytics',
    queryParam: 'Data Science & Analytics',
    icon: Database,
    description: 'SQL pipelines, Python predictive analytics, data warehouses, and BI dashboards.',
    tag: 'BIG DATA',
    accent: 'standard',
  },
  {
    name: 'Cybersecurity',
    queryParam: 'Cybersecurity',
    icon: Shield,
    description: 'Zero-trust networks, SOC operations, penetration testing, and cryptography.',
    tag: 'SECURITY DEFENSE',
    accent: 'charcoal',
  },
  {
    name: 'Cloud & DevOps',
    queryParam: 'Cloud & DevOps',
    icon: Cloud,
    description: 'Kubernetes orchestration, CI/CD automated deployment, and AWS infrastructure.',
    tag: 'INFRASTRUCTURE',
    accent: 'sky',
  },
  {
    name: 'Animation & VFX',
    queryParam: 'Animation & VFX',
    icon: Film,
    description: '3D modeling, CGI sequences, character rigging, and creative motion production.',
    tag: 'CREATIVE MEDIA',
    accent: 'standard',
  },
  {
    name: 'Graphic Design',
    queryParam: 'Graphic Design',
    icon: Palette,
    description: 'Brand identity systems, typography, publication craft, and digital art assets.',
    tag: 'VISUAL CRAFT',
    accent: 'standard',
  },
  {
    name: 'Quality Assurance & Testing',
    queryParam: 'Quality Assurance & Testing',
    icon: Bug,
    description: 'Playwright automation, REST API regression suites, and release quality control.',
    tag: 'AUTOMATION & QA',
    accent: 'standard',
  },
  {
    name: 'Product Management',
    queryParam: 'Product Management',
    icon: Kanban,
    description: 'Strategic roadmap execution, user problem discovery, and Agile sprint governance.',
    tag: 'STRATEGY',
    accent: 'lavender',
  },
  {
    name: 'Digital Marketing',
    queryParam: 'Digital Marketing',
    icon: Megaphone,
    description: 'Technical content writing, SEO optimization, developer growth, and analytics.',
    tag: 'GROWTH',
    accent: 'standard',
  },
  {
    name: 'Business & Management',
    queryParam: 'Business & Management',
    icon: Briefcase,
    description: 'Corporate strategy, Agile operations coordination, and business program leadership.',
    tag: 'OPERATIONS',
    accent: 'standard',
  },
  {
    name: 'Human Resources',
    queryParam: 'Human Resources',
    icon: Users,
    description: 'Technical talent recruitment, employee experience, and people operations.',
    tag: 'TALENT & PEOPLE',
    accent: 'standard',
  },
  {
    name: 'Internships',
    queryParam: 'Internships',
    icon: GraduationCap,
    description: 'Undergraduate and student co-op internships with verified corporate mentorship.',
    tag: 'STUDENT PATHWAYS',
    accent: 'lime',
  },
  {
    name: 'Graduate & Fresher Opportunities',
    queryParam: 'Graduate & Fresher Opportunities',
    icon: Sparkles,
    description: 'Entry-level full-time corporate opportunities tailored for 0–1 year graduates.',
    tag: 'EARLY CAREER',
    accent: 'standard',
  },
];

export function ExploreCareerCategories() {
  const counts = getCategoryCounts(ALL_COMPANIES);

  return (
    <section className="border-b border-[#DCD9CE] bg-[#F1F0E9] py-16 lg:py-24 text-[#111310]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Editorial Section Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between border-b border-[#DCD9CE] pb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#111310] shrink-0" />
              <span className="editorial-tag text-[#585A52]">
                CURATED TAXONOMY // 19 ACTIVE PATHWAYS
              </span>
            </div>
            <h2 className="mt-3 font-display text-3xl sm:text-5xl font-black uppercase tracking-tight text-[#111310]">
              FIND YOUR LANE.
            </h2>
            <p className="mt-2 text-sm text-[#585A52] max-w-xl">
              Explore companies categorized by specialized craft. We verify authentic career portals so you apply directly without consultants.
            </p>
          </div>

          <div className="mt-4 md:mt-0">
            <Link
              to="/categories"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#111310] border-b border-[#111310] pb-0.5 hover:text-[#585A52] hover:border-[#585A52] transition-colors"
            >
              <span>VIEW FULL CATEGORY INDEX</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </div>

        {/* Varied Asymmetric Tiles Grid - 19 Categories seamlessly filling 20 cells across 5 balanced rows */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {CATEGORY_TILES.map((cat) => {
            const Icon = cat.icon;
            const count = counts[cat.queryParam] ?? 0;

            // Varied styles based on tile accent
            let tileBg = 'bg-[#EAE8DE] border-[#DCD9CE] text-[#111310]';
            let iconBg = 'bg-[#F1F0E9] text-[#111310]';
            let tagColor = 'text-[#585A52]';
            let dividerColor = 'border-[#DCD9CE]';

            if (cat.accent === 'charcoal') {
              tileBg = 'bg-[#111310] border-[#2B2E27] text-[#F1F0E9]';
              iconBg = 'bg-[#20231D] text-[#C7FF43]';
              tagColor = 'text-[#C7FF43]';
              dividerColor = 'border-[#2B2E27]';
            } else if (cat.accent === 'lime') {
              tileBg = 'bg-[#E3FBA4] border-[#CCE981] text-[#111310]';
              iconBg = 'bg-[#111310] text-[#C7FF43]';
              tagColor = 'text-[#111310]';
              dividerColor = 'border-[#CCE981]';
            } else if (cat.accent === 'lavender') {
              tileBg = 'bg-[#E8E1FF] border-[#D4C7FF] text-[#111310]';
              iconBg = 'bg-[#FFFFFF] text-[#6B4EE6]';
              tagColor = 'text-[#6B4EE6]';
              dividerColor = 'border-[#D4C7FF]';
            } else if (cat.accent === 'sky') {
              tileBg = 'bg-[#E2F3FF] border-[#BAE1FF] text-[#111310]';
              iconBg = 'bg-[#FFFFFF] text-[#0284C7]';
              tagColor = 'text-[#0284C7]';
              dividerColor = 'border-[#BAE1FF]';
            } else if (cat.accent === 'orange') {
              tileBg = 'bg-[#FFE8DE] border-[#FFD0BD] text-[#111310]';
              iconBg = 'bg-[#FFFFFF] text-[#EA580C]';
              tagColor = 'text-[#EA580C]';
              dividerColor = 'border-[#FFD0BD]';
            }

            return (
              <Link
                key={cat.name}
                to={`/companies?category=${encodeURIComponent(cat.queryParam)}`}
                className={`group relative flex flex-col justify-between rounded-sm border p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${tileBg} ${cat.colSpan || ''}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm ${iconBg} shadow-xs`}>
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    </span>
                    <span className={`font-mono text-[10px] font-bold tracking-wider uppercase ${tagColor}`}>
                      {cat.tag}
                    </span>
                  </div>

                  <h3 className="mt-5 font-display text-lg font-bold tracking-tight uppercase leading-snug">
                    {cat.name}
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed opacity-85">
                    {cat.description}
                  </p>
                </div>

                <div className={`mt-6 flex items-center justify-between border-t ${dividerColor} pt-4 font-mono text-xs font-bold`}>
                  <span>
                    {count} {count === 1 ? 'Company' : 'Companies'}
                  </span>
                  <span className="flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    <span>Explore</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

      </div>
    </section>
  );
}
