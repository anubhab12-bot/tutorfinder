export interface MaskResult {
  text: string;
  wasMasked: boolean;
}

const MASK_PLACEHOLDER = '[protected — use TutorFinder platform]';

// Matches Indian & international phone numbers (8+ digits with optional separators/country code)
const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){1,3}\d{3,5}[\s.-]?\d{3,5}/g;

// Matches spaced/obfuscated digit sequences like "9 8 7 6 5 4 3 2 1 0"
const SPACED_DIGITS_REGEX = /(?:\d[\s.\-_*\/]*){8,}/g;

// Matches standard emails and obfuscated "name [at] domain [dot] com"
const EMAIL_REGEX =
  /[a-zA-Z0-9._%+-]+\s*(?:@|\[at\]|\(at\))\s*[a-zA-Z0-9.-]+\s*(?:\.|\[dot\]|\(dot\))\s*[a-zA-Z]{2,}/gi;

// Matches external URLs, WhatsApp/Telegram links, and @handles
const LINK_OR_HANDLE_REGEX =
  /(?:https?:\/\/\S+|www\.\S+|(?:wa\.me|t\.me|instagram\.com|facebook\.com|linkedin\.com)\/\S+|(?:^|\s)@[a-zA-Z0-9_.]{3,30})/gi;

// Matches explicit address labels, street/house/flat/sector/colony patterns, and 6-digit pincodes
const ADDRESS_LABEL_REGEX =
  /\b(?:address|addr|my\s+home|house\s*no\.?|flat\s*no\.?|apt\.?|apartment|plot\s*no\.?|door\s*no\.?|room\s*no\.?)\s*[:\-]?\s*[^\n.!?]{3,60}/gi;

const ADDRESS_PART_REGEX =
  /\b(?:house|flat|plot|door|room|h\.?\s*no\.?|sector|block|phase|lane|gali|street|st\.?|road|rd\.?|marg|nagar|colony|enclave|vihar|puram|chowk|bazaar|society|apartments?|residency|villa)\b(?:\s*#?\s*[a-z0-9\-\/]+){1,4}/gi;

const PINCODE_REGEX = /\b[1-9]\d{5}\b/g;

export function maskContactInfo(
  raw: string,
  _isAdmissionConfirmed = false,
): MaskResult {
  if (!raw) {
    return { text: raw, wasMasked: false };
  }

  let wasMasked = false;
  let result = raw;

  result = result.replace(EMAIL_REGEX, () => {
    wasMasked = true;
    return MASK_PLACEHOLDER;
  });

  result = result.replace(LINK_OR_HANDLE_REGEX, (match) => {
    wasMasked = true;
    const leadingSpace = match.startsWith(' ') ? ' ' : '';
    return `${leadingSpace}${MASK_PLACEHOLDER}`;
  });

  result = result.replace(ADDRESS_LABEL_REGEX, () => {
    wasMasked = true;
    return MASK_PLACEHOLDER;
  });

  result = result.replace(ADDRESS_PART_REGEX, () => {
    wasMasked = true;
    return MASK_PLACEHOLDER;
  });

  result = result.replace(PHONE_REGEX, (match) => {
    const digitsOnly = match.replace(/\D/g, '');
    // Preserve normal tuition fees (e.g. 4000, 12000), class numbers (10, 12), or years (2026)
    if (digitsOnly.length < 8) {
      return match;
    }
    wasMasked = true;
    return MASK_PLACEHOLDER;
  });

  result = result.replace(SPACED_DIGITS_REGEX, (match) => {
    const digitsOnly = match.replace(/\D/g, '');
    if (digitsOnly.length < 8) {
      return match;
    }
    wasMasked = true;
    return MASK_PLACEHOLDER;
  });

  result = result.replace(PINCODE_REGEX, () => {
    wasMasked = true;
    return MASK_PLACEHOLDER;
  });

  return { text: result, wasMasked };
}
