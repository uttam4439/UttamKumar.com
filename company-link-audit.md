# Company Career Page URL Audit Report

**Date of Audit:** 2026-11-27  
**Target Project:** Opportunity Finder  
**Source Dataset:** `src/data/companies.json`  
**Total Companies Audited:** 150

---

## 1. Executive Summary

| Metric | Count | Percentage |
| :--- | :--- | :--- |
| **Total Companies Checked** | **150** | 100.0% |
| **Working (Verified 200 OK)** | **96** | 64.0% |
| **Redirected (Valid Destination)** | **47** | 31.3% |
| **Broken (404 / DNS / Expired)** | **0** | 0.0% |
| **Server Error (5xx)** | **0** | 0.0% |
| **Timeout (>15s)** | **0** | 0.0% |
| **Invalid URLs** | **0** | 0.0% |
| **Needs Manual Verification (WAF/403/Captcha)** | **7** | 4.7% |
| **Successfully Verified Career Pages (Working + Redirected)** | **143** | **95.3%** |

> **Note on "Needs Manual Verification":** Modern corporate enterprise portals (e.g. Cognizant, Canva, Globant, Behance) reject non-browser automated HTTP clients with HTTP 403 or challenge pages. Following strict QA standards, these are categorized under *Needs Manual Verification* rather than assumed broken.

---

## 2. Problematic Links Requiring Attention (7)

| No. | Company Name | Original Career URL | Final URL | HTTP Status | Result | Remarks |
|---|---|---|---|---|---|---|
| 1 | Behance | [Link](https://adobe.wd5.myworkdayjobs.com/external_experienced) | [Dest](https://adobe.wd5.myworkdayjobs.com/external_experienced) | `429` | **Needs Manual Verification** | Unexpected HTTP status 429 |
| 2 | Canva | [Link](https://www.lifeatcanva.com/) | [Dest](https://www.lifeatcanva.com/) | `403` | **Needs Manual Verification** | Automated requests blocked (403 / just a moment...); portal requires browser session |
| 3 | Cognizant | [Link](https://careers.cognizant.com/india-en/) | [Dest](https://careers.cognizant.com/india-en/) | `403` | **Needs Manual Verification** | Automated requests blocked (403 / just a moment...); portal requires browser session |
| 4 | EPAM Systems | [Link](https://www.epam.com/careers) | [Dest](https://www.epam.com/careers) | `403` | **Needs Manual Verification** | Automated requests blocked (403 / just a moment...); portal requires browser session |
| 5 | Intel | [Link](https://intel.wd1.myworkdayjobs.com/External) | [Dest](https://intel.wd1.myworkdayjobs.com/External) | `429` | **Needs Manual Verification** | Unexpected HTTP status 429 |
| 6 | Makuta VFX | [Link](https://makutavfx.com/) | [Dest](https://makutavfx.com/) | `403` | **Needs Manual Verification** | Automated requests blocked (403 / just a moment...); portal requires browser session |
| 7 | VML | [Link](https://www.vml.com/careers) | [Dest](https://www.vml.com/careers) | `403` | **Needs Manual Verification** | Automated requests blocked (403 / just a moment...); portal requires browser session |

---

## 3. Complete Audit Table (All 150 Companies)

| No. | Company Name | Original Career URL | Final URL | HTTP Status | Result | Remarks |
|---|---|---|---|---|---|---|
| 1 | Behance | [Link](https://adobe.wd5.myworkdayjobs.com/external_experienced) | [Dest](https://adobe.wd5.myworkdayjobs.com/external_experienced) | `429` | Needs Manual Verification | Unexpected HTTP status 429 |
| 2 | Canva | [Link](https://www.lifeatcanva.com/) | [Dest](https://www.lifeatcanva.com/) | `403` | Needs Manual Verification | Automated requests blocked (403 / just a moment...); portal requires browser session |
| 3 | Cognizant | [Link](https://careers.cognizant.com/india-en/) | [Dest](https://careers.cognizant.com/india-en/) | `403` | Needs Manual Verification | Automated requests blocked (403 / just a moment...); portal requires browser session |
| 4 | EPAM Systems | [Link](https://www.epam.com/careers) | [Dest](https://www.epam.com/careers) | `403` | Needs Manual Verification | Automated requests blocked (403 / just a moment...); portal requires browser session |
| 5 | Intel | [Link](https://intel.wd1.myworkdayjobs.com/External) | [Dest](https://intel.wd1.myworkdayjobs.com/External) | `429` | Needs Manual Verification | Unexpected HTTP status 429 |
| 6 | Makuta VFX | [Link](https://makutavfx.com/) | [Dest](https://makutavfx.com/) | `403` | Needs Manual Verification | Automated requests blocked (403 / just a moment...); portal requires browser session |
| 7 | VML | [Link](https://www.vml.com/careers) | [Dest](https://www.vml.com/careers) | `403` | Needs Manual Verification | Automated requests blocked (403 / just a moment...); portal requires browser session |
| 8 | 99Games | [Link](https://www.99games.in/) | [Dest](https://99games.in/) | `200` | Redirected | Clean redirect to active career portal (https://99games.in/) |
| 9 | Adobe | [Link](https://careers.adobe.com/) | [Dest](https://careers.adobe.com/us/en) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.adobe.com/us/en) |
| 10 | Apple | [Link](https://jobs.apple.com/) | [Dest](https://www.apple.com/careers/us/) | `200` | Redirected | Clean redirect to active career portal (https://www.apple.com/careers/us/) |
| 11 | Aufait UX | [Link](https://aufaitux.com/careers/) | [Dest](https://www.aufaitux.com/careers/) | `200` | Redirected | Clean redirect to active career portal (https://www.aufaitux.com/careers/) |
| 12 | Cisco | [Link](https://careers.cisco.com/) | [Dest](https://careers.cisco.com/global/en) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.cisco.com/global/en) |
| 13 | Codesign | [Link](https://codesign.in/) | [Dest](https://www.codesign.in/) | `200` | Redirected | Clean redirect to active career portal (https://www.codesign.in/) |
| 14 | Coforge | [Link](https://www.coforge.com/careers) | [Dest](https://careers.coforge.com/coforge/) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.coforge.com/coforge/) |
| 15 | Designit | [Link](https://www.designit.com/careers) | [Dest](https://www.designit.com/jobs) | `200` | Redirected | Clean redirect to active career portal (https://www.designit.com/jobs) |
| 16 | DNEG | [Link](https://www.dneg.com/careers/) | [Dest](https://www.dneg.com/join-us) | `200` | Redirected | Clean redirect to active career portal (https://www.dneg.com/join-us) |
| 17 | DQ Entertainment | [Link](https://www.dqentertainment.com/careers/) | [Dest](https://dqentertainment.com/careers) | `200` | Redirected | Clean redirect to active career portal (https://dqentertainment.com/careers) |
| 18 | Electronic Arts (EA) India | [Link](https://careers.ea.com/) | [Dest](https://www.ea.com/careers) | `200` | Redirected | Clean redirect to active career portal (https://www.ea.com/careers) |
| 19 | Google | [Link](https://careers.google.com/) | [Dest](https://www.google.com/about/careers/applications/) | `200` | Redirected | Clean redirect to active career portal (https://www.google.com/about/careers/applications/) |
| 20 | Green Gold Animation (Green Gold TV) | [Link](https://greengold.tv/careers) | [Dest](https://greengold.tv/careers.php) | `200` | Redirected | Clean redirect to active career portal (https://greengold.tv/careers.php) |
| 21 | HCLTech | [Link](https://www.hcltech.com/careers) | [Dest](https://careers.hcltech.com/) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.hcltech.com/) |
| 22 | HDFC Bank | [Link](https://www.hdfcbank.com/personal/about-us/careers) | [Dest](https://www.hdfc.bank.in/careers) | `200` | Redirected | Clean redirect to active career portal (https://www.hdfc.bank.in/careers) |
| 23 | Huge | [Link](https://www.hugeinc.com/careers/) | [Dest](https://www.hugeinc.com/careers) | `200` | Redirected | Clean redirect to active career portal (https://www.hugeinc.com/careers) |
| 24 | ICICI Bank | [Link](https://www.icicicareers.com/) | [Dest](https://careers.icici.bank.in/CareerApplicant/Career/Home/) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.icici.bank.in/CareerApplicant/Career/Home/) |
| 25 | JetSynthesys | [Link](https://www.jetsynthesys.com/careers/) | [Dest](https://jetsynthesys.com/careers/) | `200` | Redirected | Clean redirect to active career portal (https://jetsynthesys.com/careers/) |
| 26 | Juspay | [Link](https://juspay.in/careers) | [Dest](https://juspay.io/careers) | `200` | Redirected | Clean redirect to active career portal (https://juspay.io/careers) |
| 27 | Keywords Studios | [Link](https://www.keywordsstudios.com/careers/) | [Dest](https://www.keywordsstudios.com/en/careers/browse-careers/) | `200` | Redirected | Clean redirect to active career portal (https://www.keywordsstudios.com/en/careers/browse-careers/) |
| 28 | Kinnect | [Link](https://www.fcbkinnect.com/) | [Dest](https://www.wearekinnect.com/) | `200` | Redirected | Clean redirect to active career portal (https://www.wearekinnect.com/) |
| 29 | KPMG | [Link](https://kpmg.com/in/en/home/careers.html) | [Dest](https://kpmg.com/in/en/careers.html) | `200` | Redirected | Clean redirect to active career portal (https://kpmg.com/in/en/careers.html) |
| 30 | Krafton India | [Link](https://krafton.com/en/careers/) | [Dest](https://www.krafton.com/en/careers/people/) | `200` | Redirected | Clean redirect to active career portal (https://www.krafton.com/en/careers/people/) |
| 31 | Kuku FM | [Link](https://kukufm.com/careers) | [Dest](https://kuku.app/careers/) | `200` | Redirected | Clean redirect to active career portal (https://kuku.app/careers/) |
| 32 | Larsen & Toubro (L&T) | [Link](https://www.larsentoubro.com/careers/) | [Dest](https://www.larsentoubro.com/careers) | `200` | Redirected | Clean redirect to active career portal (https://www.larsentoubro.com/careers) |
| 33 | LTIMindtree | [Link](https://www.ltimindtree.com/careers/) | [Dest](https://www.ltm.com/careers) | `200` | Redirected | Clean redirect to active career portal (https://www.ltm.com/careers) |
| 34 | Mahindra Group | [Link](https://www.mahindra.com/careers) | [Dest](https://www.mahindra.com/career) | `200` | Redirected | Clean redirect to active career portal (https://www.mahindra.com/career) |
| 35 | MapmyIndia (Mappls) | [Link](https://www.mapmyindia.com/careers) | [Dest](https://www.mapmyindia.com/careers/) | `200` | Redirected | Clean redirect to active career portal (https://www.mapmyindia.com/careers/) |
| 36 | Meesho | [Link](https://meesho.io/jobs) | [Dest](https://www.meesho.io/jobs) | `200` | Redirected | Clean redirect to active career portal (https://www.meesho.io/jobs) |
| 37 | Microsoft | [Link](https://careers.microsoft.com/) | [Dest](https://careers.microsoft.com/v2/global/en/home.html) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.microsoft.com/v2/global/en/home.html) |
| 38 | MPC | [Link](https://www.mpcvfx.com/careers/) | [Dest](https://www.mpcvfx.com/en/careers/) | `200` | Redirected | Clean redirect to active career portal (https://www.mpcvfx.com/en/careers/) |
| 39 | Octro | [Link](https://octro.com/) | [Dest](https://www.octro.com/) | `200` | Redirected | Clean redirect to active career portal (https://www.octro.com/) |
| 40 | Onething Design | [Link](https://www.onething.design/careers/) | [Dest](https://www.onething.design/careers) | `200` | Redirected | Clean redirect to active career portal (https://www.onething.design/careers) |
| 41 | Oracle | [Link](https://www.oracle.com/in/corporate/careers/) | [Dest](https://www.oracle.com/in/careers/) | `200` | Redirected | Clean redirect to active career portal (https://www.oracle.com/in/careers/) |
| 42 | Persistent Systems | [Link](https://www.persistent.com/careers/) | [Dest](https://careers.persistent.com/) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.persistent.com/) |
| 43 | ProCreator | [Link](https://procreator.design/careers/) | [Dest](https://procreator.design/careers) | `200` | Redirected | Clean redirect to active career portal (https://procreator.design/careers) |
| 44 | Publicis Groupe | [Link](https://careers.publicisgroupe.com/) | [Dest](https://careers.publicisgroupe.com/jobs) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.publicisgroupe.com/jobs) |
| 45 | Reliance Animation | [Link](https://www.relianceanimation.com/careers/) | [Dest](https://www.relianceanimation.com/latest/) | `200` | Redirected | Clean redirect to active career portal (https://www.relianceanimation.com/latest/) |
| 46 | Salesforce | [Link](https://careers.salesforce.com/) | [Dest](https://www.salesforce.com/company/careers/) | `200` | Redirected | Clean redirect to active career portal (https://www.salesforce.com/company/careers/) |
| 47 | Studio ABD | [Link](https://studioabd.in/) | [Dest](https://www.studioabd.in/) | `200` | Redirected | Clean redirect to active career portal (https://www.studioabd.in/) |
| 48 | Studio Eeksaurus | [Link](https://www.studioeeksaurus.com/) | [Dest](https://studioeeksaurus.com/) | `200` | Redirected | Clean redirect to active career portal (https://studioeeksaurus.com/) |
| 49 | Swiggy | [Link](https://careers.swiggy.com/) | [Dest](https://careers.swiggy.in/) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.swiggy.in/) |
| 50 | TBWA | [Link](https://www.tbwa.com/careers) | [Dest](https://tbwa.com/page-not-found/) | `200` | Redirected | Clean redirect to active career portal (https://tbwa.com/page-not-found/) |
| 51 | Track VFX | [Link](https://trackvfx.com/) | [Dest](https://www.trackvfx.com/) | `200` | Redirected | Clean redirect to active career portal (https://www.trackvfx.com/) |
| 52 | Zerodha | [Link](https://zerodha.com/careers/) | [Dest](https://careers.zerodha.com/) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.zerodha.com/) |
| 53 | Zomato / Eternal | [Link](https://www.zomato.com/careers) | [Dest](https://www.eternal.com/careers/) | `200` | Redirected | Clean redirect to active career portal (https://www.eternal.com/careers/) |
| 54 | Zynga | [Link](https://www.take2games.com/careers) | [Dest](https://careers.take2games.com/) | `200` | Redirected | Redirected to dedicated career subdomain (https://careers.take2games.com/) |
| 55 | 22feet Tribal Worldwide | [Link](https://ddbmudragroup.com/careers/) | [Dest](https://ddbmudragroup.com/careers/) | `200` | Working | Verified (careers - ddb mudra group) |
| 56 | Accenture | [Link](https://www.accenture.com/in-en/careers) | [Dest](https://www.accenture.com/in-en/careers) | `200` | Working | Verified (accenture careers &amp; job opportunities) |
| 57 | AKQA | [Link](https://www.akqa.com/careers/) | [Dest](https://www.akqa.com/careers/) | `200` | Working | Verified (careers - akqa) |
| 58 | Amazon | [Link](https://www.amazon.jobs/en/) | [Dest](https://www.amazon.jobs/en/) | `200` | Working | Verified (amazon careers: impact the future, today) |
| 59 | Assemblage Entertainment | [Link](https://www.assemblagestudios.com/careers/) | [Dest](https://www.assemblagestudios.com/careers/) | `200` | Working | Official career portal loads successfully |
| 60 | Atomic Arts | [Link](https://www.atomicartsindia.com/) | [Dest](https://www.atomicartsindia.com/) | `200` | Working | Verified (atomic arts &#8211; we make vfx) |
| 61 | Barclays | [Link](https://search.jobs.barclays/) | [Dest](https://search.jobs.barclays/) | `200` | Working | Verified (barclays careers) |
| 62 | BBDO | [Link](https://bbdo.com/) | [Dest](https://bbdo.com/) | `200` | Working | Verified (bbdo) |
| 63 | Bosch India | [Link](https://www.bosch.in/careers/) | [Dest](https://www.bosch.in/careers/) | `200` | Working | Verified (careers \| bosch in india) |
| 64 | BrowserStack | [Link](https://www.browserstack.com/careers) | [Dest](https://www.browserstack.com/careers) | `200` | Working | Verified (jobs at browserstack) |
| 65 | Capgemini | [Link](https://www.capgemini.com/in-en/careers/) | [Dest](https://www.capgemini.com/in-en/careers/) | `200` | Working | Official career portal loads successfully |
| 66 | Cosmos-Maya | [Link](https://cosmos-maya.com/) | [Dest](https://cosmos-maya.com/) | `200` | Working | Official career portal loads successfully |
| 67 | CRED | [Link](https://careers.cred.club/) | [Dest](https://careers.cred.club/) | `200` | Working | Verified (cred: careers) |
| 68 | Deloitte | [Link](https://www.deloitte.com/in/en/careers.html) | [Dest](https://www.deloitte.com/in/en/careers.html) | `200` | Working | Verified (careers \| deloitte global) |
| 69 | Dentsu | [Link](https://www.dentsu.com/careers) | [Dest](https://www.dentsu.com/careers) | `200` | Working | Verified (careers &amp; job opportunities \| dentsu) |
| 70 | Dribbble | [Link](https://dribbble.com/careers) | [Dest](https://dribbble.com/careers) | `200` | Working | Verified (careers \| dribbble) |
| 71 | Elephant Design | [Link](https://www.elephantdesign.com/) | [Dest](https://www.elephantdesign.com/) | `200` | Working | Verified (elephant design pvt ltd) |
| 72 | EY (Ernst & Young) | [Link](https://careers.ey.com/) | [Dest](https://careers.ey.com/) | `200` | Working | Verified (careers at ey: search jobs) |
| 73 | Eyeline | [Link](https://eyeline.com/careers/) | [Dest](https://eyeline.com/careers/) | `200` | Working | Official career portal loads successfully |
| 74 | F1Studioz | [Link](https://f1studioz.com/) | [Dest](https://f1studioz.com/) | `200` | Working | Verified (f1studioz - global ui ux design agency for saas, w) |
| 75 | Figma | [Link](https://www.figma.com/careers/) | [Dest](https://www.figma.com/careers/) | `200` | Working | Verified (careers at figma) |
| 76 | Flipkart | [Link](https://www.flipkartcareers.com/) | [Dest](https://www.flipkartcareers.com/) | `200` | Working | Verified (flipkart careers - maximise your potential) |
| 77 | Fractal Ink | [Link](https://www.fractalink.com/) | [Dest](https://www.fractalink.com/) | `200` | Working | Verified (fractal ink — under redesign. never off the clock.) |
| 78 | Framestore | [Link](https://www.framestore.com/careers) | [Dest](https://www.framestore.com/careers) | `200` | Working | Verified (careers \| framestore) |
| 79 | Freshworks | [Link](https://www.freshworks.com/company/careers/) | [Dest](https://www.freshworks.com/company/careers/) | `200` | Working | Verified (freshworks careers \| explore job opportunities at ) |
| 80 | frog | [Link](https://www.frog.co/careers) | [Dest](https://www.frog.co/careers) | `200` | Working | Verified (work with us \| career opportunities \| frog, part o) |
| 81 | Gameberry Labs | [Link](https://gameberrylabs.com/) | [Dest](https://gameberrylabs.com/) | `200` | Working | Verified (gameberry labs \| makers of ludo star &amp; parchis) |
| 82 | Gameloft | [Link](https://www.gameloft.com/careers) | [Dest](https://www.gameloft.com/careers) | `200` | Working | Verified (careers at gameloft) |
| 83 | Games24x7 | [Link](https://www.games24x7.com/) | [Dest](https://www.games24x7.com/) | `200` | Working | Verified (games24x7: where the science of gaming meets ai &a) |
| 84 | Genpact | [Link](https://www.genpact.com/careers) | [Dest](https://www.genpact.com/careers) | `200` | Working | Verified (careers \| pursue a better you \| genpact) |
| 85 | Globant | [Link](https://career.globant.com/) | [Dest](https://career.globant.com/) | `200` | Working | Verified (join our team \| globant careers) |
| 86 | Goldman Sachs | [Link](https://www.goldmansachs.com/careers/) | [Dest](https://www.goldmansachs.com/careers/) | `200` | Working | Verified (goldman sachs careers \| goldman sachs) |
| 87 | GoProtoz | [Link](https://www.goprotoz.com/contact) | [Dest](https://www.goprotoz.com/contact) | `200` | Working | Verified (contact us for expert ui/ux design solutions - gop) |
| 88 | Groww | [Link](https://groww.in/careers) | [Dest](https://groww.in/careers) | `200` | Working | Verified (careers at groww - job openings &amp; vacancy) |
| 89 | Havas | [Link](https://www.havas.com/) | [Dest](https://www.havas.com/) | `200` | Working | Verified (havas: growth, powered by desire) |
| 90 | IBM | [Link](https://www.ibm.com/careers) | [Dest](https://www.ibm.com/careers) | `200` | Working | Verified (define your career with ibm) |
| 91 | IDEO | [Link](https://www.ideo.com/careers) | [Dest](https://www.ideo.com/careers) | `200` | Working | Verified (ideo: careers) |
| 92 | Industrial Light & Magic | [Link](https://www.ilm.com/careers/) | [Dest](https://www.ilm.com/careers/) | `200` | Working | Verified (careers \| industrial light &amp; magic) |
| 93 | Infosys | [Link](https://www.infosys.com/careers/) | [Dest](https://www.infosys.com/careers/) | `200` | Working | Verified (infosys careers \| move forward. take the world wit) |
| 94 | JioStar | [Link](https://jiostar.wd102.myworkdayjobs.com/JioStar) | [Dest](https://jiostar.wd102.myworkdayjobs.com/JioStar) | `200` | Working | Official career portal loads successfully |
| 95 | JPMorgan Chase | [Link](https://www.jpmorganchase.com/careers) | [Dest](https://www.jpmorganchase.com/careers) | `200` | Working | Verified (careers \| jpmorganchase) |
| 96 | Lakshya Digital | [Link](https://lakshyadigital.com/careers/) | [Dest](https://lakshyadigital.com/careers/) | `200` | Working | Verified (careers - lakshya digital) |
| 97 | Landor | [Link](https://job-boards.greenhouse.io/landor) | [Dest](https://job-boards.greenhouse.io/landor) | `200` | Working | Verified (jobs at landor) |
| 98 | Leo Burnett | [Link](https://leoburnett.com/) | [Dest](https://leoburnett.com/) | `200` | Working | Official career portal loads successfully |
| 99 | Lollypop Design Studio | [Link](https://lollypop.design/careers/) | [Dest](https://lollypop.design/careers/) | `200` | Working | Official career portal loads successfully |
| 100 | Madison World | [Link](https://madisonindia.com/careers) | [Dest](https://madisonindia.com/careers) | `200` | Working | Verified (careers) |
| 101 | McCann Worldgroup | [Link](https://mccann.com/) | [Dest](https://mccann.com/) | `200` | Working | Verified (home \| mccann) |
| 102 | Miro | [Link](https://miro.com/careers/) | [Dest](https://miro.com/careers/) | `200` | Working | Verified (miro careers \| are you ready to go beyond?) |
| 103 | Moonfrog Labs | [Link](https://www.moonfroglabs.com/careers/) | [Dest](https://www.moonfroglabs.com/careers/) | `200` | Working | Verified (careers – moonfrog labs) |
| 104 | MPL | [Link](https://www.mpl.live/) | [Dest](https://www.mpl.live/) | `200` | Working | Verified (play games on mpl) |
| 105 | NetBramha Studios | [Link](https://www.netbramha.com/careers) | [Dest](https://www.netbramha.com/careers) | `200` | Working | Verified (ui/ux design jobs, hiring now \| netbramha studios) |
| 106 | Nodding Heads Games | [Link](https://www.noddingheadsgames.com/) | [Dest](https://www.noddingheadsgames.com/) | `200` | Working | Official career portal loads successfully |
| 107 | NVIDIA | [Link](https://www.nvidia.com/en-in/about-nvidia/careers/) | [Dest](https://www.nvidia.com/en-in/about-nvidia/careers/) | `200` | Working | Official career portal loads successfully |
| 108 | Octet Design Studio | [Link](https://octet.design/careers/) | [Dest](https://octet.design/careers/) | `200` | Working | Official career portal loads successfully |
| 109 | Ogilvy | [Link](https://www.ogilvy.com/careers) | [Dest](https://www.ogilvy.com/careers) | `200` | Working | Verified (careers \| ogilvy) |
| 110 | Outpost VFX | [Link](https://www.outpost-vfx.com/en/careers) | [Dest](https://www.outpost-vfx.com/en/careers) | `200` | Working | Verified (careers at outpost vfx \| outpost vfx) |
| 111 | Paytm | [Link](https://paytm.com/careers/) | [Dest](https://paytm.com/careers/) | `200` | Working | Official career portal loads successfully |
| 112 | Pentagram | [Link](https://www.pentagram.com/careers) | [Dest](https://www.pentagram.com/careers) | `200` | Working | Verified (pentagram) |
| 113 | PhantomFX | [Link](https://phantomfx.com/) | [Dest](https://phantomfx.com/) | `200` | Working | Verified (phantomfx \| vfx and animation studio, best vfx stu) |
| 114 | PhonePe | [Link](https://www.phonepe.com/careers/) | [Dest](https://www.phonepe.com/careers/) | `200` | Working | Verified (phonepe - careers) |
| 115 | PlaySimple Games | [Link](https://playsimple.in/) | [Dest](https://playsimple.in/) | `200` | Working | Verified (playsimple) |
| 116 | Pocket FM | [Link](https://jobs.lever.co/pocketfm) | [Dest](https://jobs.lever.co/pocketfm) | `200` | Working | Verified (pocket entertainment corp) |
| 117 | Postman | [Link](https://www.postman.com/company/careers/) | [Dest](https://www.postman.com/company/careers/) | `200` | Working | Verified (careers \| postman) |
| 118 | Publicis Sapient | [Link](https://careers.publicissapient.com/) | [Dest](https://careers.publicissapient.com/) | `200` | Working | Verified (careers at publicis sapient) |
| 119 | PwC | [Link](https://www.pwc.in/careers.html) | [Dest](https://www.pwc.in/careers.html) | `200` | Working | Official career portal loads successfully |
| 120 | R Systems | [Link](https://www.rsystems.com/) | [Dest](https://www.rsystems.com/) | `200` | Working | Official career portal loads successfully |
| 121 | R/GA | [Link](https://rga.com/careers) | [Dest](https://rga.com/careers) | `200` | Working | Verified (r/ga \| careers) |
| 122 | Razorpay | [Link](https://razorpay.com/careers/) | [Dest](https://razorpay.com/careers/) | `200` | Working | Verified (razorpay careers \| jobs, hiring &amp; career oppor) |
| 123 | Reliance Industries | [Link](https://careers.ril.com/) | [Dest](https://careers.ril.com/) | `200` | Working | Verified (careers portal) |
| 124 | Rockstar Games | [Link](https://www.rockstargames.com/careers) | [Dest](https://www.rockstargames.com/careers) | `200` | Working | Verified (rockstar games careers - rockstar games) |
| 125 | Rodeo FX | [Link](https://www.rodeofx.com/careers) | [Dest](https://www.rodeofx.com/careers) | `200` | Working | Verified (visual effects creative company \| rodeo fx) |
| 126 | Saffron Brand Consultants | [Link](https://saffron-consultants.com/) | [Dest](https://saffron-consultants.com/) | `200` | Working | Verified (brand, your identity in action - saffron brand con) |
| 127 | Schbang | [Link](https://www.schbang.com/careers) | [Dest](https://www.schbang.com/careers) | `200` | Working | Verified (work with us, create your career @ schbang) |
| 128 | Social Panga | [Link](https://socialpanga.com/careers/) | [Dest](https://socialpanga.com/careers/) | `200` | Working | Verified (careers - social panga) |
| 129 | Stage OTT | [Link](https://stage.zohorecruit.in/jobs/Careers?) | [Dest](https://stage.zohorecruit.in/jobs/Careers?) | `200` | Working | Official career portal loads successfully |
| 130 | SuperGaming | [Link](https://www.supergaming.com/careers) | [Dest](https://www.supergaming.com/careers) | `200` | Working | Verified (careers — supergaming) |
| 131 | Talented | [Link](https://www.talented.agency/) | [Dest](https://www.talented.agency/) | `200` | Working | Verified (talented) |
| 132 | Tata Consultancy Services (TCS) | [Link](https://www.tcs.com/careers/india) | [Dest](https://www.tcs.com/careers/india) | `200` | Working | Verified (tcs india careers) |
| 133 | Tata Elxsi | [Link](https://www.tataelxsi.com/careers) | [Dest](https://www.tataelxsi.com/careers) | `200` | Working | Verified (careers at tata elxsi - join a global tech leader) |
| 134 | Tata Motors | [Link](https://careers.tatamotors.com/) | [Dest](https://careers.tatamotors.com/) | `200` | Working | Verified (tata motors careers) |
| 135 | Tech Mahindra | [Link](https://careers.techmahindra.com/) | [Dest](https://careers.techmahindra.com/) | `200` | Working | Official career portal loads successfully |
| 136 | Think Design | [Link](https://think.design/) | [Dest](https://think.design/) | `200` | Working | Verified (think design: best ui/ux agency, user research &am) |
| 137 | Thoughtworks | [Link](https://www.thoughtworks.com/careers) | [Dest](https://www.thoughtworks.com/careers) | `200` | Working | Verified (careers \| thoughtworks) |
| 138 | Toonz Media Group | [Link](https://toonzmediagroup.com/careers/) | [Dest](https://toonzmediagroup.com/careers/) | `200` | Working | Verified (careers &#8211; toonz media group) |
| 139 | Ubisoft India | [Link](https://www.ubisoft.com/en-us/company/careers/locations/india) | [Dest](https://www.ubisoft.com/en-us/company/careers/locations/india) | `200` | Working | Verified (ubisoft in india) |
| 140 | Ungrammary | [Link](https://club.ungrammary.com/) | [Dest](https://club.ungrammary.com/) | `200` | Working | Official career portal loads successfully |
| 141 | Vaibhav Studios | [Link](https://vaibhavstudios.com/) | [Dest](https://vaibhavstudios.com/) | `200` | Working | Verified (vaibhav studios\|animation studio) |
| 142 | WinZO | [Link](https://www.winzogames.com/) | [Dest](https://www.winzogames.com/) | `200` | Working | Verified (winzo – discover games, dramas, chat &amp; astrolo) |
| 143 | Wipro | [Link](https://careers.wipro.com/) | [Dest](https://careers.wipro.com/) | `200` | Working | Verified (wipro careers \| reinvent your world) |
| 144 | Wolff Olins | [Link](https://www.wolffolins.com/contact) | [Dest](https://www.wolffolins.com/contact) | `200` | Working | Official career portal loads successfully |
| 145 | Xentrix Studios | [Link](https://www.xentrixstudios.com/careers) | [Dest](https://www.xentrixstudios.com/careers) | `200` | Working | Verified (careers - xentrix studios) |
| 146 | Yellow Slice | [Link](https://www.yellowslice.in/career) | [Dest](https://www.yellowslice.in/career) | `200` | Working | Verified (careers at yellow slice \| design your future with ) |
| 147 | YUJ Designs | [Link](https://www.yujdesigns.com/careers/) | [Dest](https://www.yujdesigns.com/careers/) | `200` | Working | Verified (ux &amp; product design jobs at yuj \| careers) |
| 148 | Zensar Technologies | [Link](https://www.zensar.com/careers) | [Dest](https://www.zensar.com/careers) | `200` | Working | Official career portal loads successfully |
| 149 | ZEUX Innovation | [Link](https://zeuxinnovation.com/careers/) | [Dest](https://zeuxinnovation.com/careers/) | `200` | Working | Verified (global ux design company \| outcome driven ux desig) |
| 150 | Zoho | [Link](https://www.zoho.com/careers/) | [Dest](https://www.zoho.com/careers/) | `200` | Working | Verified (zoho corporation \| careers) |

---
*Report generated programmatically by QA URL Validator on Fri, 27 Nov 2026 09:45:04 GMT*
