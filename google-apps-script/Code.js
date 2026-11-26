/**
 * ==============================================================================
 * Opportunity Finder — Google Apps Script Web App Backend
 * Connects the React Opportunity Finder Submission Form to Google Sheets
 * ==============================================================================
 * 
 * Setup Instructions:
 * 1. Open your Google Spreadsheet (e.g. "Opportunity Finder Submissions").
 * 2. In the top menu, go to Extensions > Apps Script.
 * 3. Delete any boilerplate code and paste the entirety of this file into Code.gs.
 * 4. Click Save (disk icon).
 * 5. Click Deploy > New deployment:
 *    - Select type: "Web app"
 *    - Description: "Opportunity Finder Submissions v1"
 *    - Execute as: "Me" (your Google account)
 *    - Who has access: "Anyone" (allows public visitors to submit without sign-in)
 * 6. Click Deploy, authorize permissions when prompted, and copy the Web App URL:
 *    (e.g., https://script.google.com/macros/s/AKfycbx.../exec)
 * 7. Add this URL to your local .env file as:
 *    VITE_GOOGLE_SCRIPT_URL=https://script.google.com/macros/s/AKfycbx.../exec
 * ==============================================================================
 */

// Column headers corresponding exactly to specification
var HEADERS = [
  'Submission ID',
  'Submission Date',
  'Submission Type',
  'Submitter Name',
  'Email Address',
  'Company Name',
  'Official Career Portal / Vacancy URL',
  'Specialty / Category Details',
  'Verification Status'
];

/**
 * Handles HTTP GET requests (Health check and status verification)
 */
function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({
    status: 'ok',
    service: 'Opportunity Finder Submissions API',
    timestamp: new Date().toISOString(),
    message: 'Google Apps Script endpoint is live and accepting POST submissions.'
  })).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Handles HTTP POST requests from the Opportunity Finder submission form.
 * Supports both JSON payloads (via text/plain to prevent CORS preflight)
 * and URL-encoded form parameters.
 */
function doPost(e) {
  // Concurrency lock to prevent simultaneous race conditions when writing to sheets
  var lock = LockService.getScriptLock();
  
  try {
    // Wait up to 10 seconds for concurrent requests to clear
    var hasLock = lock.tryLock(10000);
    if (!hasLock) {
      return createJsonResponse(false, 'Server is currently busy processing other submissions. Please retry in a few seconds.', null, 429);
    }

    // 1. Parse incoming payload from either postData.contents or e.parameter
    var data = parseRequestData(e);
    if (!data) {
      return createJsonResponse(false, 'Invalid or empty submission payload.', null, 400);
    }

    // 2. Normalize and trim all user inputs
    var submissionType = String(data.submissionType || data.type || 'submit').trim().toLowerCase();
    var fullName = String(data.fullName || data.name || '').trim();
    var email = String(data.email || '').trim().toLowerCase();
    var companyName = String(data.companyName || data.company || '').trim();
    var officialUrl = String(data.officialUrl || data.url || '').trim();
    var message = String(data.message || data.details || '').trim();

    // 3. Independent Backend Validation (do not rely on frontend alone)
    if (!email) {
      return createJsonResponse(false, 'Email address is required.', null, 400);
    }
    var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return createJsonResponse(false, 'Invalid email address format.', null, 400);
    }

    if (!companyName) {
      return createJsonResponse(false, 'Company name or topic is required.', null, 400);
    }

    if (submissionType !== 'feedback') {
      if (!officialUrl) {
        return createJsonResponse(false, 'Official career portal or application URL is required.', null, 400);
      }
      var urlRegex = /^https?:\/\/.+/i;
      if (!urlRegex.test(officialUrl)) {
        return createJsonResponse(false, 'Official URL must start with http:// or https://.', null, 400);
      }
    }

    if (!message) {
      return createJsonResponse(false, 'Please provide category details or context for verification.', null, 400);
    }

    // 4. Get or initialize the target Spreadsheet and Sheet
    var sheet = getOrInitSubmissionsSheet();

    // 5. Basic spam / duplicate check (last 5 minutes)
    if (isDuplicateSubmission(sheet, companyName, officialUrl, email)) {
      return createJsonResponse(false, 'A submission for this company was recently received and is already pending verification.', null, 409);
    }

    // 6. Generate unique Submission ID and timestamp
    var submissionId = String(data.submissionId || generateSubmissionId());
    var formattedDate = Utilities.formatDate(new Date(), 'Asia/Kolkata', "yyyy-MM-dd HH:mm:ss 'IST'");
    var displayType = getFriendlySubmissionType(submissionType);
    var verificationStatus = 'Pending'; // Default initial status; requires manual verification

    // 7. Append row with exact column ordering
    var rowData = [
      submissionId,
      formattedDate,
      displayType,
      fullName || 'Anonymous / Not Provided',
      email,
      companyName,
      officialUrl || 'N/A (General Feedback)',
      message,
      verificationStatus
    ];

    sheet.appendRow(rowData);

    // Return structured success response
    return createJsonResponse(true, 'Submission received successfully and queued for manual verification.', {
      submissionId: submissionId,
      submissionDate: formattedDate,
      verificationStatus: verificationStatus
    });

  } catch (error) {
    Logger.log('Error processing submission: ' + error.toString());
    return createJsonResponse(false, 'Internal server error processing submission: ' + error.message, null, 500);
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {
      // Ignored if lock was not held
    }
  }
}

/**
 * Extracts payload whether sent as text/plain JSON or application/x-www-form-urlencoded
 */
function parseRequestData(e) {
  if (!e) return null;

  // JSON in postData.contents
  if (e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (err) {
      // Not raw JSON, fall through to parameters
    }
  }

  // URL parameters or form body
  if (e.parameter && Object.keys(e.parameter).length > 0) {
    return e.parameter;
  }

  return null;
}

/**
 * Formats submission type to human-readable label
 */
function getFriendlySubmissionType(type) {
  switch (type) {
    case 'submit':
      return 'Official Career Page / Opportunity';
    case 'report':
      return 'Broken Link / Error Report';
    case 'feedback':
      return 'General Feedback / Inquiry';
    default:
      return type;
  }
}

/**
 * Generates an alphanumeric submission ID
 */
function generateSubmissionId() {
  var dateStr = Utilities.formatDate(new Date(), 'GMT', 'yyyyMMdd');
  var randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return 'SUB-' + dateStr + '-' + randomSuffix;
}

// Default Spreadsheet ID (from your Google Sheet URL)
var DEFAULT_SPREADSHEET_ID = '1ZA-AkVh3MYg-12VMpkWKoc4S3rLwkB2nZ3sQwgFEMJU';

/**
 * Retrieves the target Google Spreadsheet instance.
 * Works if bound to the sheet (Extensions > Apps Script) or standalone via ID.
 */
function getSpreadsheet() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) return ss;
  } catch (e) {}
  return SpreadsheetApp.openById(DEFAULT_SPREADSHEET_ID);
}

/**
 * Retrieves the "Submissions" sheet (or creates it with styled headers if new)
 */
function getOrInitSubmissionsSheet() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName('Submissions');

  if (!sheet) {
    // If "Sheet1" is default and empty, rename it; otherwise create a new sheet
    var activeSheet = ss.getActiveSheet();
    if (activeSheet && activeSheet.getLastRow() === 0) {
      sheet = activeSheet;
      sheet.setName('Submissions');
    } else {
      sheet = ss.insertSheet('Submissions');
    }
  }

  // If header row does not exist, initialize it
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#1C1F1A');
    headerRange.setFontColor('#C7FF43');
    headerRange.setFontFamily('Roboto Mono');
    sheet.setFrozenRows(1);
    
    // Auto-adjust initial column widths
    for (var i = 1; i <= HEADERS.length; i++) {
      sheet.setColumnWidth(i, 180);
    }
  }

  return sheet;
}

/**
 * Checks the last 20 rows for identical submissions in the past 5 minutes
 */
function isDuplicateSubmission(sheet, companyName, officialUrl, email) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;

  var startRow = Math.max(2, lastRow - 15);
  var numRows = lastRow - startRow + 1;
  var values = sheet.getRange(startRow, 1, numRows, HEADERS.length).getValues();

  var now = new Date().getTime();
  var fiveMinutes = 5 * 60 * 1000;

  for (var i = values.length - 1; i >= 0; i--) {
    var row = values[i];
    var rowDate = new Date(row[1]).getTime();
    var rowEmail = String(row[4] || '').toLowerCase().trim();
    var rowCompany = String(row[5] || '').toLowerCase().trim();
    var rowUrl = String(row[6] || '').toLowerCase().trim();

    if (rowCompany === companyName.toLowerCase().trim() &&
        (officialUrl ? rowUrl === officialUrl.toLowerCase().trim() : true) &&
        rowEmail === email &&
        (now - rowDate < fiveMinutes)) {
      return true;
    }
  }

  return false;
}

/**
 * Returns a JSON output with CORS headers
 */
function createJsonResponse(success, message, data, statusCode) {
  var response = {
    success: success,
    message: message,
    data: data || null,
    statusCode: statusCode || (success ? 200 : 400),
    timestamp: new Date().toISOString()
  };

  return ContentService.createTextOutput(JSON.stringify(response))
    .setMimeType(ContentService.MimeType.JSON);
}
