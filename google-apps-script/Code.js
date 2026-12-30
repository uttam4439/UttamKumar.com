/**
 * ==============================================================================
 * Opportunity Finder — Google Apps Script Backend
 * 1. Submission Intake -> Google Sheets Pending Review Queue (`doPost`)
 * 2. Manual Review & Approval -> Publish to Supabase `active_opportunities`
 * ==============================================================================
 *
 * Setup Instructions (Quick):
 * 1. Open your Google Spreadsheet (e.g. "Opportunity Finder Submissions").
 * 2. Open Extensions > Apps Script and paste this file into Code.gs.
 * 3. Configure Script Properties (Project Settings > Script properties) BEFORE publishing:
 *    - SUPABASE_URL              = https://hzhnkhvtamcgqglgojsg.supabase.co
 *    - SUPABASE_SERVICE_ROLE_KEY = <your Supabase service_role key>
 * 4. Run `installTriggersOnce()` once from the Apps Script editor (or use the
 *    custom "Opportunity Finder" menu in the spreadsheet) and authorize permissions.
 * 5. Deploy > Manage deployments > New version (Web app, Execute as: Me, Access: Anyone).
 * ==============================================================================
 */

var DEFAULT_SPREADSHEET_ID = '1ZA-AkVh3MYg-12VMpkWKoc4S3rLwkB2nZ3sQwgFEMJU';
var QUEUE_SHEET_NAME = 'Active Opportunities Queue';
var LEGACY_SHEET_NAME = 'Submissions';

var ALLOWED_OPPORTUNITY_TYPES = [
  'Internship',
  'Full-time',
  'Part-time',
  'Contract',
  'Apprenticeship',
  'Fellowship',
  'Walk-in Drive',
  'Campus Drive',
  'Off-campus Drive',
];

var ALLOWED_COMPENSATION_PERIODS = ['monthly', 'yearly', 'hourly', 'one_time'];

var QUEUE_HEADERS = [
  'Submission ID',          // A (1)
  'Submitted At (IST)',     // B (2)
  'Review Status',          // C (3): Pending | Approved | Rejected
  'Company ID',             // D (4)
  'Company Name',           // E (5)
  'Opportunity Title',      // F (6)
  'Opportunity Type',       // G (7)
  'Location',               // H (8)
  'Compensation Status',    // I (9): Disclosed | Not disclosed
  'Salary Min',             // J (10)
  'Salary Max',             // K (11)
  'Currency',               // L (12)
  'Compensation Period',    // M (13)
  'Application Start',      // N (14): YYYY-MM-DD (optional)
  'Application End',        // O (15): YYYY-MM-DD (mandatory, Asia/Kolkata)
  'Source Name',            // P (16)
  'Source URL',             // Q (17)
  'Application URL',        // R (18)
  'Eligibility',            // S (19)
  'Description',            // T (20)
  'Submitter Contact',      // U (21)
  'Published Record ID',    // V (22)
  'Publish Sync Note',      // W (23)
];

var LEGACY_HEADERS = [
  'Submission ID',
  'Submission Date',
  'Submission Type',
  'Submitter Name',
  'Email Address',
  'Company Name',
  'Official Career Portal / Vacancy URL',
  'Specialty / Category Details',
  'Verification Status',
];

/**
 * Adds a custom review & publishing menu to Google Sheets.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Opportunity Finder')
    .addItem('Publish Selected Approved Row', 'publishSelectedApprovedRow')
    .addItem('Sync All Approved Rows to Supabase', 'syncAllApprovedRows')
    .addItem('Sync Rejected Rows (Unpublish)', 'syncRejectedRows')
    .addSeparator()
    .addItem('Initialize / Format Queue Sheet', 'initializeQueueSheetUi')
    .addToUi();
}

/**
 * Run once in the Apps Script editor to enable automatic publishing when
 * column C (Review Status) is changed to "Approved" or "Rejected".
 */
function installTriggersOnce() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'onSheetEditTrigger') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('onSheetEditTrigger')
    .forSpreadsheet(getSpreadsheet())
    .onEdit()
    .create();
}

function initializeQueueSheetUi() {
  getOrInitQueueSheet();
  SpreadsheetApp.getUi().alert('Active Opportunities Queue sheet is ready.');
}

/**
 * HTTP GET health check endpoint.
 */
function doGet() {
  return ContentService.createTextOutput(
    JSON.stringify({
      status: 'ok',
      service: 'Opportunity Finder Active Opportunities Queue API',
      timestamp: new Date().toISOString(),
      queueSheet: QUEUE_SHEET_NAME,
    }),
  ).setMimeType(ContentService.MimeType.JSON);
}

/**
 * HTTP POST intake endpoint: validates inputs, prevents recent/queue duplicates,
 * and stores submissions with Review Status = "Pending" (never auto-published).
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(10000)) {
      return createJsonResponse(false, 'Queue is currently busy. Please retry in a few seconds.', null, 429);
    }

    var data = parseRequestData(e);
    if (!data) {
      return createJsonResponse(false, 'Invalid or empty submission payload.', null, 400);
    }

    var submissionType = String(data.submissionType || data.type || 'submit').trim().toLowerCase();
    var isStructuredOpportunity =
      submissionType === 'active_opportunity' ||
      Boolean(data.title && data.applicationEnd && (data.sourceUrl || data.applicationUrl));

    if (isStructuredOpportunity) {
      return handleActiveOpportunitySubmission(data);
    }

    return handleLegacySubmission(data, submissionType);
  } catch (error) {
    Logger.log('Submission error: ' + error.toString());
    return createJsonResponse(false, 'Server error processing submission: ' + error.message, null, 500);
  } finally {
    try {
      lock.releaseLock();
    } catch (err) {
      // ignore
    }
  }
}

function handleActiveOpportunitySubmission(data) {
  var companyId = String(data.companyId || '').trim();
  var companyName = collapseSpaces(data.companyName || data.company || '');
  var title = collapseSpaces(data.title || '');
  var opportunityType = String(data.opportunityType || '').trim();
  var location = collapseSpaces(data.location || '');
  var compensationStatus = normalizeCompensationStatus(data.compensationStatus);
  var salaryMin = parseOptionalNumber(data.salaryMin);
  var salaryMax = parseOptionalNumber(data.salaryMax);
  var currency = String(data.compensationCurrency || 'INR').trim().toUpperCase() || 'INR';
  var compensationPeriod = String(data.compensationPeriod || '').trim().toLowerCase();
  var applicationStart = normalizeDateString(data.applicationStart);
  var applicationEnd = normalizeDateString(data.applicationEnd);
  var sourceName = collapseSpaces(data.sourceName || '');
  var sourceUrl = String(data.sourceUrl || '').trim();
  var applicationUrl = String(data.applicationUrl || data.officialUrl || '').trim();
  var eligibility = String(data.eligibility || '').trim();
  var description = String(data.description || data.message || '').trim();
  var email = String(data.email || '').trim().toLowerCase();
  var fullName = String(data.fullName || data.name || '').trim();

  if (!companyName) return createJsonResponse(false, 'Company or organization name is required.', null, 400);
  if (!title || title.length < 2) return createJsonResponse(false, 'Opportunity title is required.', null, 400);
  if (ALLOWED_OPPORTUNITY_TYPES.indexOf(opportunityType) === -1) {
    return createJsonResponse(false, 'Unsupported opportunity type: ' + opportunityType, null, 400);
  }
  if (!location || location.length < 2) return createJsonResponse(false, 'Location is required.', null, 400);
  if (!applicationEnd) {
    return createJsonResponse(false, 'Mandatory application closing date (YYYY-MM-DD) is required.', null, 400);
  }
  if (applicationStart && applicationEnd < applicationStart) {
    return createJsonResponse(false, 'Application closing date cannot precede opening date.', null, 400);
  }
  if (!sourceName) return createJsonResponse(false, 'Source publisher name is required.', null, 400);
  if (!isValidHttpUrl(sourceUrl)) {
    return createJsonResponse(false, 'A valid http(s) original source announcement URL is compulsory.', null, 400);
  }
  if (!isValidHttpUrl(applicationUrl)) {
    return createJsonResponse(false, 'A valid http(s) official application URL is required.', null, 400);
  }
  if (!eligibility || eligibility.length < 2) return createJsonResponse(false, 'Eligibility details are required.', null, 400);
  if (!description || description.length < 10) {
    return createJsonResponse(false, 'Description must be at least 10 characters.', null, 400);
  }

  if (compensationStatus === 'Disclosed') {
    if (salaryMin === null && salaryMax === null) {
      return createJsonResponse(false, 'Enter salary/stipend min or max when compensation is Disclosed.', null, 400);
    }
    if (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) {
      return createJsonResponse(false, 'Maximum compensation cannot be less than minimum compensation.', null, 400);
    }
    if (ALLOWED_COMPENSATION_PERIODS.indexOf(compensationPeriod) === -1) {
      return createJsonResponse(false, 'Valid compensation period (monthly/yearly/hourly/one_time) is required.', null, 400);
    }
  } else {
    salaryMin = null;
    salaryMax = null;
    compensationPeriod = '';
  }

  var sheet = getOrInitQueueSheet();
  if (isDuplicateQueueEntry(sheet, companyName, title, applicationEnd, applicationUrl)) {
    return createJsonResponse(
      false,
      'This opportunity is already queued or approved for the same closing date.',
      null,
      409,
    );
  }

  var submissionId = String(data.submissionId || generateSubmissionId());
  var submittedAtIst = Utilities.formatDate(new Date(), 'Asia/Kolkata', "yyyy-MM-dd HH:mm:ss 'IST'");
  var contactLabel = fullName && email ? fullName + ' <' + email + '>' : email || fullName || 'Owner / Curator';

  var row = [
    submissionId,
    submittedAtIst,
    'Pending', // Always starts Pending; manual approval required before publishing
    companyId,
    companyName,
    title,
    opportunityType,
    location,
    compensationStatus,
    salaryMin !== null ? salaryMin : '',
    salaryMax !== null ? salaryMax : '',
    currency,
    compensationPeriod,
    applicationStart || '',
    applicationEnd,
    sourceName,
    sourceUrl,
    applicationUrl,
    eligibility,
    description,
    contactLabel,
    '',
    'Awaiting manual review in spreadsheet',
  ];

  sheet.appendRow(row);
  var newRowIdx = sheet.getLastRow();
  applyQueueStatusValidation(sheet, newRowIdx);

  return createJsonResponse(true, 'Opportunity queued in Google Spreadsheet for manual review.', {
    submissionId: submissionId,
    submissionDate: submittedAtIst,
    reviewStatus: 'Pending',
  });
}

function handleLegacySubmission(data, submissionType) {
  var fullName = String(data.fullName || data.name || '').trim();
  var email = String(data.email || '').trim().toLowerCase();
  var companyName = collapseSpaces(data.companyName || data.company || '');
  var officialUrl = String(data.officialUrl || data.url || '').trim();
  var message = String(data.message || data.details || '').trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return createJsonResponse(false, 'Valid email address is required.', null, 400);
  }
  if (!companyName) {
    return createJsonResponse(false, 'Company name or subject is required.', null, 400);
  }
  if (submissionType !== 'feedback' && !isValidHttpUrl(officialUrl)) {
    return createJsonResponse(false, 'Official URL must start with http:// or https://.', null, 400);
  }
  if (!message) {
    return createJsonResponse(false, 'Please provide details for verification.', null, 400);
  }

  var sheet = getOrInitLegacySheet();
  var submissionId = String(data.submissionId || generateSubmissionId());
  var formattedDate = Utilities.formatDate(new Date(), 'Asia/Kolkata', "yyyy-MM-dd HH:mm:ss 'IST'");

  sheet.appendRow([
    submissionId,
    formattedDate,
    submissionType === 'report' ? 'Broken Link / Error Report' : submissionType === 'feedback' ? 'General Feedback / Inquiry' : 'Official Career Page',
    fullName || 'Anonymous / Not Provided',
    email,
    companyName,
    officialUrl || 'N/A (General Feedback)',
    message,
    'Pending',
  ]);

  return createJsonResponse(true, 'Submission received and queued in Google Spreadsheet.', {
    submissionId: submissionId,
    submissionDate: formattedDate,
    verificationStatus: 'Pending',
  });
}

/**
 * Trigger handler when editor updates column C (Review Status) in Active Opportunities Queue.
 */
function onSheetEditTrigger(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== QUEUE_SHEET_NAME) return;
  if (e.range.getRow() <= 1 || e.range.getColumn() !== 3) return;

  var statusVal = String(e.value || sheet.getRange(e.range.getRow(), 3).getValue()).trim();
  if (statusVal === 'Approved') {
    publishQueueRowToSupabase(sheet, e.range.getRow());
  } else if (statusVal === 'Rejected') {
    unpublishRejectedQueueRow(sheet, e.range.getRow());
  }
}

function publishSelectedApprovedRow() {
  var sheet = getSpreadsheet().getActiveSheet();
  if (sheet.getName() !== QUEUE_SHEET_NAME) {
    SpreadsheetApp.getUi().alert('Switch to the "' + QUEUE_SHEET_NAME + '" tab and select a row first.');
    return;
  }
  var rowIdx = sheet.getActiveRange().getRow();
  if (rowIdx <= 1) {
    SpreadsheetApp.getUi().alert('Select a data row below the header.');
    return;
  }
  var reviewStatus = String(sheet.getRange(rowIdx, 3).getValue()).trim();
  if (reviewStatus !== 'Approved') {
    SpreadsheetApp.getUi().alert('Set Column C (Review Status) to "Approved" before publishing.');
    return;
  }
  var result = publishQueueRowToSupabase(sheet, rowIdx);
  SpreadsheetApp.getUi().alert(result.message);
}

function syncAllApprovedRows() {
  var sheet = getOrInitQueueSheet();
  var lastRow = sheet.getLastRow();
  var published = 0;
  var failed = 0;
  for (var r = 2; r <= lastRow; r++) {
    var status = String(sheet.getRange(r, 3).getValue()).trim();
    if (status === 'Approved') {
      var res = publishQueueRowToSupabase(sheet, r);
      if (res.ok) published++;
      else failed++;
    }
  }
  SpreadsheetApp.getUi().alert('Sync complete. Published/Updated: ' + published + ', Errors: ' + failed);
}

function syncRejectedRows() {
  var sheet = getOrInitQueueSheet();
  var lastRow = sheet.getLastRow();
  var updated = 0;
  for (var r = 2; r <= lastRow; r++) {
    var status = String(sheet.getRange(r, 3).getValue()).trim();
    var dbId = String(sheet.getRange(r, 22).getValue()).trim();
    if (status === 'Rejected' && dbId) {
      if (unpublishRejectedQueueRow(sheet, r)) updated++;
    }
  }
  SpreadsheetApp.getUi().alert('Updated ' + updated + ' rejected record(s) in Supabase.');
}

function publishQueueRowToSupabase(sheet, rowIdx) {
  var props = PropertiesService.getScriptProperties();
  var supabaseUrl = String(props.getProperty('SUPABASE_URL') || '').trim().replace(/\/+$/, '');
  var serviceRoleKey = String(props.getProperty('SUPABASE_SERVICE_ROLE_KEY') || '').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    var msg = 'Missing Script Properties SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.';
    sheet.getRange(rowIdx, 23).setValue('Error: ' + msg);
    return { ok: false, message: msg };
  }

  var vals = sheet.getRange(rowIdx, 1, 1, QUEUE_HEADERS.length).getValues()[0];
  var submissionId = String(vals[0] || '').trim();
  var companyId = String(vals[3] || '').trim() || null;
  var companyName = collapseSpaces(vals[4] || '');
  var title = collapseSpaces(vals[5] || '');
  var opportunityType = String(vals[6] || '').trim();
  var location = collapseSpaces(vals[7] || '');
  var compensationStatus = normalizeCompensationStatus(vals[8]);
  var salaryMin = compensationStatus === 'Disclosed' ? parseOptionalNumber(vals[9]) : null;
  var salaryMax = compensationStatus === 'Disclosed' ? parseOptionalNumber(vals[10]) : null;
  var currency = String(vals[11] || 'INR').trim().toUpperCase() || 'INR';
  var period = compensationStatus === 'Disclosed' ? String(vals[12] || '').trim().toLowerCase() : null;
  var appStart = normalizeDateString(vals[13]);
  var appEnd = normalizeDateString(vals[14]);
  var sourceName = collapseSpaces(vals[15] || '');
  var sourceUrl = String(vals[16] || '').trim();
  var appUrl = String(vals[17] || '').trim();
  var eligibility = String(vals[18] || '').trim();
  var description = String(vals[19] || '').trim();
  var existingDbId = String(vals[21] || '').trim();

  var validationError = validateRowForPublish({
    companyName: companyName,
    title: title,
    opportunityType: opportunityType,
    location: location,
    compensationStatus: compensationStatus,
    salaryMin: salaryMin,
    salaryMax: salaryMax,
    period: period,
    appStart: appStart,
    appEnd: appEnd,
    sourceName: sourceName,
    sourceUrl: sourceUrl,
    appUrl: appUrl,
    eligibility: eligibility,
    description: description,
  });

  if (validationError) {
    sheet.getRange(rowIdx, 23).setValue('Blocked: ' + validationError);
    return { ok: false, message: validationError };
  }

  var payload = {
    submission_id: submissionId || null,
    company_id: companyId,
    title: title,
    company_name: companyName,
    opportunity_type: opportunityType,
    location: location,
    salary_min: salaryMin,
    salary_max: salaryMax,
    compensation_currency: currency,
    compensation_period: period,
    compensation_status: compensationStatus,
    application_start: appStart || null,
    application_end: appEnd,
    source_name: sourceName,
    source_url: sourceUrl,
    application_url: appUrl,
    description: description,
    eligibility: eligibility,
    status: 'Active',
  };

  var endpoint = existingDbId
    ? supabaseUrl + '/rest/v1/active_opportunities?id=eq.' + encodeURIComponent(existingDbId)
    : supabaseUrl + '/rest/v1/active_opportunities';
  var method = existingDbId ? 'patch' : 'post';

  var resp = UrlFetchApp.fetch(endpoint, {
    method: method,
    contentType: 'application/json',
    headers: {
      apikey: serviceRoleKey,
      Authorization: 'Bearer ' + serviceRoleKey,
      Prefer: 'return=representation',
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });

  var code = resp.getResponseCode();
  var text = resp.getContentText();
  if (code < 200 || code >= 300) {
    var errMsg = 'Supabase HTTP ' + code + ': ' + text.slice(0, 180);
    sheet.getRange(rowIdx, 23).setValue(errMsg);
    return { ok: false, message: errMsg };
  }

  var rows = [];
  try {
    rows = JSON.parse(text);
  } catch (err) {
    rows = [];
  }
  var saved = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  var savedId = saved && saved.id ? String(saved.id) : existingDbId;
  var effectiveStatus = saved && saved.status ? String(saved.status) : 'Active';
  var syncStamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', "yyyy-MM-dd HH:mm 'IST'");

  if (savedId) {
    sheet.getRange(rowIdx, 22).setValue(savedId);
  }
  sheet.getRange(rowIdx, 23).setValue('Synced (' + effectiveStatus + ') at ' + syncStamp);
  return { ok: true, message: 'Published successfully as ' + effectiveStatus + ' (' + savedId + ').' };
}

function unpublishRejectedQueueRow(sheet, rowIdx) {
  var dbId = String(sheet.getRange(rowIdx, 22).getValue()).trim();
  if (!dbId) {
    sheet.getRange(rowIdx, 23).setValue('Rejected before publication (not in public database)');
    return false;
  }
  var props = PropertiesService.getScriptProperties();
  var supabaseUrl = String(props.getProperty('SUPABASE_URL') || '').trim().replace(/\/+$/, '');
  var serviceRoleKey = String(props.getProperty('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  if (!supabaseUrl || !serviceRoleKey) return false;

  var resp = UrlFetchApp.fetch(
    supabaseUrl + '/rest/v1/active_opportunities?id=eq.' + encodeURIComponent(dbId),
    {
      method: 'patch',
      contentType: 'application/json',
      headers: {
        apikey: serviceRoleKey,
        Authorization: 'Bearer ' + serviceRoleKey,
      },
      payload: JSON.stringify({ status: 'Rejected' }),
      muteHttpExceptions: true,
    },
  );
  if (resp.getResponseCode() >= 200 && resp.getResponseCode() < 300) {
    sheet.getRange(rowIdx, 23).setValue('Unpublished (Rejected)');
    return true;
  }
  return false;
}

function validateRowForPublish(row) {
  if (!row.companyName || row.companyName.length < 2) return 'Missing valid Company Name.';
  if (!row.title || row.title.length < 2) return 'Missing valid Opportunity Title.';
  if (ALLOWED_OPPORTUNITY_TYPES.indexOf(row.opportunityType) === -1) return 'Invalid Opportunity Type.';
  if (!row.location || row.location.length < 2) return 'Missing Location.';
  if (!row.appEnd) return 'Application End date (YYYY-MM-DD) is mandatory.';
  if (row.appStart && row.appEnd < row.appStart) return 'Application End date must be on or after Start date.';
  if (!row.sourceName || row.sourceName.length < 2) return 'Missing Source Name.';
  if (!isValidHttpUrl(row.sourceUrl)) return 'Invalid Source URL.';
  if (!isValidHttpUrl(row.appUrl)) return 'Invalid Application URL.';
  if (!row.eligibility || row.eligibility.length < 2) return 'Missing Eligibility details.';
  if (!row.description || row.description.length < 10) return 'Description must be at least 10 characters.';
  if (row.compensationStatus === 'Disclosed') {
    if (row.salaryMin === null && row.salaryMax === null) return 'Disclosed compensation requires Min or Max amount.';
    if (row.salaryMin !== null && row.salaryMax !== null && row.salaryMax < row.salaryMin) return 'Salary Max cannot be below Salary Min.';
    if (ALLOWED_COMPENSATION_PERIODS.indexOf(row.period) === -1) return 'Invalid Compensation Period.';
  }
  return null;
}

function isDuplicateQueueEntry(sheet, companyName, title, appEnd, appUrl) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;
  var startRow = Math.max(2, lastRow - 199);
  var rows = sheet.getRange(startRow, 1, lastRow - startRow + 1, QUEUE_HEADERS.length).getValues();
  var targetCompany = collapseSpaces(companyName).toLowerCase();
  var targetTitle = collapseSpaces(title).toLowerCase();
  var targetUrl = String(appUrl || '').trim().replace(/\/+$/, '').toLowerCase();

  for (var i = 0; i < rows.length; i++) {
    var rStatus = String(rows[i][2] || '').trim();
    if (rStatus === 'Rejected') continue;
    var rCompany = collapseSpaces(rows[i][4] || '').toLowerCase();
    var rTitle = collapseSpaces(rows[i][5] || '').toLowerCase();
    var rEnd = normalizeDateString(rows[i][14]);
    var rUrl = String(rows[i][17] || '').trim().replace(/\/+$/, '').toLowerCase();

    if (rCompany === targetCompany && rEnd === appEnd && (rTitle === targetTitle || rUrl === targetUrl)) {
      return true;
    }
  }
  return false;
}

function getSpreadsheet() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) return ss;
  } catch (err) {}
  return SpreadsheetApp.openById(DEFAULT_SPREADSHEET_ID);
}

function getOrInitQueueSheet() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(QUEUE_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(QUEUE_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(QUEUE_HEADERS);
    var headerRange = sheet.getRange(1, 1, 1, QUEUE_HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#344B38');
    headerRange.setFontColor('#F7F7EF');
    sheet.setFrozenRows(1);
    for (var i = 1; i <= QUEUE_HEADERS.length; i++) {
      sheet.setColumnWidth(i, i === 20 ? 320 : 165);
    }
  }
  return sheet;
}

function getOrInitLegacySheet() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(LEGACY_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(LEGACY_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(LEGACY_HEADERS);
    var headerRange = sheet.getRange(1, 1, 1, LEGACY_HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#344B38');
    headerRange.setFontColor('#F7F7EF');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function applyQueueStatusValidation(sheet, rowIdx) {
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Pending', 'Approved', 'Rejected'], true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(rowIdx, 3).setDataValidation(rule);
}

function collapseSpaces(val) {
  return String(val || '').trim().replace(/\s+/g, ' ');
}

function normalizeCompensationStatus(val) {
  var clean = collapseSpaces(val).toLowerCase();
  return clean === 'disclosed' ? 'Disclosed' : 'Not disclosed';
}

function parseOptionalNumber(val) {
  if (val === null || val === undefined || String(val).trim() === '') return null;
  var n = Number(val);
  return isNaN(n) || !isFinite(n) || n < 0 ? null : n;
}

function normalizeDateString(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Kolkata', 'yyyy-MM-dd');
  }
  var clean = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  if (/^\d{4}-\d{2}-\d{2}T/.test(clean)) return clean.slice(0, 10);
  var parsed = new Date(clean);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, 'Asia/Kolkata', 'yyyy-MM-dd');
  }
  return '';
}

function isValidHttpUrl(raw) {
  if (!raw) return false;
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(String(raw).trim());
}

function parseRequestData(e) {
  if (!e) return null;
  if (e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (err) {}
  }
  if (e.parameter && Object.keys(e.parameter).length > 0) return e.parameter;
  return null;
}

function generateSubmissionId() {
  var dateStr = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd');
  var randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return 'SUB-' + dateStr + '-' + randomSuffix;
}

function createJsonResponse(success, message, data, statusCode) {
  return ContentService.createTextOutput(
    JSON.stringify({
      success: success,
      message: message,
      data: data || null,
      statusCode: statusCode || (success ? 200 : 400),
      timestamp: new Date().toISOString(),
    }),
  ).setMimeType(ContentService.MimeType.JSON);
}
