/**
 * scripts/apply-link-repairs.js
 * Updates the company database src/data/companies.json with approved repair URLs.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const jsonPath = path.join(rootDir, 'src/data/companies.json');

const replacements = {
  "22feet Tribal Worldwide": "https://ddbmudragroup.com/careers/",
  "Atomic Arts": "https://www.atomicartsindia.com/",
  "Behance": "https://adobe.wd5.myworkdayjobs.com/external_experienced",
  "Canva": "https://www.lifeatcanva.com/",
  "Cognizant": "https://careers.cognizant.com/india-en/",
  "EPAM Systems": "https://www.epam.com/careers",
  "F1Studioz": "https://f1studioz.com/",
  "Globant": "https://career.globant.com/",
  "GoProtoz": "https://www.goprotoz.com/contact",
  "Intel": "https://intel.wd1.myworkdayjobs.com/External",
  "JioStar": "https://jiostar.wd102.myworkdayjobs.com/JioStar",
  "Landor": "https://job-boards.greenhouse.io/landor",
  "Madison World": "https://madisonindia.com/careers",
  "Makuta VFX": "https://makutavfx.com/",
  "McCann Worldgroup": "https://mccann.com/",
  "Ungrammary": "https://club.ungrammary.com/",
  "VML": "https://www.vml.com/careers",
  "Wolff Olins": "https://www.wolffolins.com/contact"
};

const raw = fs.readFileSync(jsonPath, 'utf8');
const companies = JSON.parse(raw);

console.log(`Loaded ${companies.length} companies from database.`);

let updatedCount = 0;
for (const company of companies) {
  if (replacements[company.name]) {
    const newUrl = replacements[company.name];
    const oldUrl = company.careersUrl;
    company.careersUrl = newUrl;
    company.lastVerified = "2026-11-27";
    updatedCount++;
    console.log(`Updated [${company.id}] ${company.name}:`);
    console.log(`  Old: ${oldUrl}`);
    console.log(`  New: ${newUrl}`);
  }
}

if (companies.length !== 150) {
  throw new Error(`Expected 150 companies, but got ${companies.length}! Aborting.`);
}

fs.writeFileSync(jsonPath, JSON.stringify(companies, null, 2) + '\n', 'utf8');
console.log(`\nSuccessfully updated ${updatedCount} companies in src/data/companies.json.`);
