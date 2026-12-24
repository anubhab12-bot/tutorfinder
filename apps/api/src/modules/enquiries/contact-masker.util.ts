export interface MaskResult {
  text: string;
  wasMasked: boolean;
}

const MASK_PLACEHOLDER = '[hidden until admission confirmed]';

// Matches Indian & international phone numbers (10+ digits with optional separators/country code)
const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){1,2}\d{3,5}[\s.-]?\d{3,5}/g;

// Matches standard emails and obfuscated "name [at] domain [dot] com"
const EMAIL_REGEX =
  /[a-zA-Z0-9._%+-]+\s*(?:@|\[at\]|\(at\))\s*[a-zA-Z0-9.-]+\s*(?:\.|\[dot\]|\(dot\))\s*[a-zA-Z]{2,}/gi;

// Matches external URLs, WhatsApp/Telegram links, and @handles
const LINK_OR_HANDLE_REGEX =
  /(?:https?:\/\/\S+|www\.\S+|(?:wa\.me|t\.me|instagram\.com|facebook\.com|linkedin\.com)\/\S+|(?:^|\s)@[a-zA-Z0-9_.]{3,30})/gi;

export function maskContactInfo(raw: string, isAdmissionConfirmed: boolean): MaskResult {
  if (isAdmissionConfirmed || !raw) {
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

  result = result.replace(PHONE_REGEX, (match) => {
    const digitsOnly = match.replace(/\D/g, '');
    // Preserve normal tuition fees (e.g. 4000, 12000), class numbers (10), or years (2026)
    if (digitsOnly.length < 8) {
      return match;
    }
    wasMasked = true;
    return MASK_PLACEHOLDER;
  });

  return { text: result, wasMasked };
}
