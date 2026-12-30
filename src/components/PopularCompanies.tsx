import { Building2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { sortCompanies } from '../utils/companyFilters';
import { CompanyCard } from './CompanyCard';
import { PageContainer } from './ui/PageContainer';
import { SectionHeader } from './ui/SectionHeader';

export function PopularCompanies() {
  const featuredCompanies = sortCompanies(ALL_COMPANIES, 'featured').slice(0, 4);

  return (
    <section className="border-b border-[#D4D9C4] bg-[#F8F8F0] py-12 sm:py-16 lg:py-20">
      <PageContainer>
        <SectionHeader
          eyebrow="Featured Employers"
          eyebrowIcon={Building2}
          title="Popular Companies to Explore"
          description="Explore leading technology companies and enterprise employers with verified official career portals across India and globally."
          action={
            <Link
              to="/companies"
              className="btn-tertiary inline-flex items-center text-sm"
            >
              View all companies
            </Link>
          }
        />

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {featuredCompanies.map((company) => (
            <CompanyCard key={company.id} company={company} />
          ))}
        </div>
      </PageContainer>
    </section>
  );
}
