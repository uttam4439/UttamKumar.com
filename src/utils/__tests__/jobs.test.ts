import { describe, expect, it } from 'vitest';
import { ALL_JOBS } from '../../data/jobsRepository';
import { DEFAULT_FILTER_STATE, filterJobs, sortJobs } from '../jobFilters';
import { searchJobs } from '../jobSearch';
import {
  detectDuplicateJobs,
  findJobById,
  getEffectiveJobStatus,
  isValidHttpUrl,
} from '../jobValidation';

describe('Job Search & Filter Business Logic', () => {
  it('validates HTTP and HTTPS URLs and rejects unsafe schemes', () => {
    expect(isValidHttpUrl('https://company.com/careers/job-1')).toBe(true);
    expect(isValidHttpUrl('http://careers.example.org/apply')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isValidHttpUrl('not-a-url')).toBe(false);
    expect(isValidHttpUrl('')).toBe(false);
  });

  it('searches across title, company, skills, location, and category', () => {
    expect(searchJobs(ALL_JOBS, 'SwiftUI').some((j) => j.id === 'SAMPLE-001')).toBe(true);
    expect(searchJobs(ALL_JOBS, 'Northstar').length).toBeGreaterThanOrEqual(2);
    expect(searchJobs(ALL_JOBS, 'Bengaluru Kotlin').some((j) => j.id === 'SAMPLE-006')).toBe(true);
    expect(searchJobs(ALL_JOBS, '   ').length).toBe(ALL_JOBS.length);
  });

  it('filters individually and in combination', () => {
    const refDate = new Date('2026-11-12T12:00:00Z');
    const internships = filterJobs(
      ALL_JOBS,
      {
        ...DEFAULT_FILTER_STATE,
        jobType: 'Internship',
        includeExpired: false,
      },
      refDate,
    );
    expect(internships.length).toBeGreaterThan(0);
    expect(internships.every((j) => j.jobType === 'Internship')).toBe(true);

    const combined = filterJobs(
      ALL_JOBS,
      {
        ...DEFAULT_FILTER_STATE,
        workMode: 'Remote',
        category: 'Software Development',
        includeExpired: false,
      },
      refDate,
    );
    expect(combined.length).toBeGreaterThan(0);
    expect(
      combined.every((j) => j.workMode === 'Remote' && j.category === 'Software Development')
    ).toBe(true);
  });

  it('sorts by latest posted date and by company name', () => {
    const refDate = new Date('2026-11-12T12:00:00Z');
    const byLatest = sortJobs(ALL_JOBS, 'latest', refDate);
    expect(byLatest[0].id).toBe('SAMPLE-001');
    // Expired job should appear after active ones
    expect(getEffectiveJobStatus(byLatest[byLatest.length - 1], refDate)).toBe('expired');

    const byCompany = sortJobs(ALL_JOBS, 'company', refDate);
    expect(byCompany[0].company.localeCompare(byCompany[1].company)).toBeLessThanOrEqual(0);
  });

  it('detects effective status including expired deadlines', () => {
    const sampleActive = findJobById(ALL_JOBS, 'SAMPLE-001')!;
    expect(getEffectiveJobStatus(sampleActive, new Date('2026-11-12T12:00:00Z'))).toBe('active');
    expect(getEffectiveJobStatus(sampleActive, new Date('2026-12-20T12:00:00Z'))).toBe('expired');

    const sampleExpired = findJobById(ALL_JOBS, 'SAMPLE-013')!;
    expect(getEffectiveJobStatus(sampleExpired, new Date('2026-11-12T12:00:00Z'))).toBe('expired');

    const sampleUnverified = findJobById(ALL_JOBS, 'SAMPLE-014')!;
    expect(getEffectiveJobStatus(sampleUnverified, new Date('2026-11-12T12:00:00Z'))).toBe(
      'unverified'
    );
  });

  it('detects duplicate records accurately', () => {
    expect(detectDuplicateJobs(ALL_JOBS)).toEqual([]);

    const duplicated = [ALL_JOBS[0], { ...ALL_JOBS[0] }];
    const issues = detectDuplicateJobs(duplicated);
    expect(issues.length).toBeGreaterThanOrEqual(3);
  });

  it('ensures all dataset records have valid URLs and ISO dates', () => {
    for (const job of ALL_JOBS) {
      expect(isValidHttpUrl(job.applicationUrl)).toBe(true);
      expect(isValidHttpUrl(job.sourceUrl)).toBe(true);
      expect(job.postedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(job.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (job.applicationDeadline) {
        expect(job.applicationDeadline).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
});
