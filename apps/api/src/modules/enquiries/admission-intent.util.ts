export interface AdmissionIntentResult {
  hasNewClassIntent: boolean;
  suggestedClassLevel: string | null;
  suggestedSubject: string | null;
  confidence: number;
  reason: string;
  confirmedClasses: string[];
  hasPositiveAgreement: boolean;
  agreementTargetClass: string | null;
  agreementTargetSubject: string | null;
}

export interface ChatMessageForIntent {
  senderRole?: string;
  senderName?: string;
  body?: string;
}

const NUMBER_WORDS: Record<string, number> = {
  first: 1,
  one: 1,
  second: 2,
  two: 2,
  third: 3,
  three: 3,
  fourth: 4,
  four: 4,
  fifth: 5,
  five: 5,
  sixth: 6,
  six: 6,
  seventh: 7,
  seven: 7,
  eighth: 8,
  eight: 8,
  ninth: 9,
  nine: 9,
  tenth: 10,
  ten: 10,
  eleventh: 11,
  eleven: 11,
  twelfth: 12,
  twelve: 12,
};

const ROMAN_CLASS_MAP: Record<string, string> = {
  xii: 'Class 12',
  xi: 'Class 11',
  x: 'Class 10',
  ix: 'Class 9',
  viii: 'Class 8',
  vii: 'Class 7',
  vi: 'Class 6',
  v: 'Class 5',
  iv: 'Class 4',
  iii: 'Class 3',
  ii: 'Class 2',
  i: 'Class 1',
};

const SUBJECT_ALIASES: [RegExp, string][] = [
  [/\b(?:computer\s*science|comp\s*sci|cs)\b/i, 'Computer Science'],
  [/\b(?:mathematics|maths|math)\b/i, 'Mathematics'],
  [/\b(?:physics|phy)\b/i, 'Physics'],
  [/\b(?:chemistry|chem)\b/i, 'Chemistry'],
  [/\b(?:biology|bio)\b/i, 'Biology'],
  [/\b(?:science)\b/i, 'Science'],
  [/\b(?:english|eng)\b/i, 'English'],
  [/\b(?:hindi)\b/i, 'Hindi'],
  [/\b(?:bengali|bangla)\b/i, 'Bengali'],
  [/\b(?:accountancy|accounts)\b/i, 'Accountancy'],
  [/\b(?:economics|eco)\b/i, 'Economics'],
  [/\b(?:business\s*studies|bst)\b/i, 'Business Studies'],
  [/\b(?:history)\b/i, 'History'],
  [/\b(?:geography|geo)\b/i, 'Geography'],
  [/\b(?:social\s*studies|sst)\b/i, 'Social Studies'],
  [/\b(?:python)\b/i, 'Python'],
  [/\b(?:java)\b/i, 'Java'],
  [/\b(?:coding|programming)\b/i, 'Coding'],
  [/\b(?:dance|kathak|bharatanatyam|hip\s*hop)\b/i, 'Dance'],
  [/\b(?:singing|vocal|music)\b/i, 'Singing & Music'],
  [/\b(?:guitar)\b/i, 'Guitar'],
  [/\b(?:piano|keyboard)\b/i, 'Piano / Keyboard'],
  [/\b(?:art|drawing|painting)\b/i, 'Drawing & Painting'],
];

const POSITIVE_INTENT_PATTERNS: [RegExp, number][] = [
  [/\b(?:also|another|extra|additional|second|next)\b/i, 18],
  [/\b(?:book|reserve|confirm|admission|enroll|join|joining)\b/i, 24],
  [/\b(?:seat|batch|slot)\b/i, 16],
  [/\b(?:need|want|looking\s+for|interested\s+in|can\s+we|please|add)\b/i, 14],
  [/\b(?:brother|sister|sibling|son|daughter|cousin|friend|kid|child)\b/i, 15],
  [/\b(?:fee|fees|timing|schedule|start\s+date)\b/i, 10],
];

const NEGATIVE_INTENT_PATTERNS: [RegExp, number][] = [
  [/\b(?:cancel|never\s+mind|not\s+needed|don't\s+want|do\s+not\s+want|skip|no\s+thanks)\b/i, -40],
  [/\b(?:already\s+booked|just\s+asking|only\s+enquiring)\b/i, -18],
];

const POSITIVE_AGREEMENT_REGEX =
  /\b(?:yes|yeah|yep|yup|ok|okay|ok\s+confirm|yes\s+confirm|confirm|confirmed|agree|agreed|sure|done|deal|proceed|go\s+ahead|book\s+it|create\s+batch|let'?s\s+(?:start|do\s+it|confirm|book)|haan|ha|theek\s+hai|thik\s+hai)\b/i;

const NEGATIVE_AGREEMENT_REGEX =
  /\b(?:no|not\s+yet|wait|cancel|don't|do\s+not|later|maybe|cannot|can't|decline)\b/i;

export function isPositiveAgreementMessage(text: string): boolean {
  const clean = (text ?? '').trim();
  if (!clean || clean.length > 140) return false;
  if (NEGATIVE_AGREEMENT_REGEX.test(clean)) return false;
  return POSITIVE_AGREEMENT_REGEX.test(clean);
}

export function extractClassLevel(text: string): string | null {
  if (!text) return null;

  // 1. Explicit "class 12", "class12", "std 11", "grade 10"
  const explicitNum = text.match(
    /\b(?:class|std|standard|grade)\s*[-:]?\s*(1[0-2]|[1-9])\b/i,
  ) ?? text.match(/\bclass(1[0-2]|[1-9])\b/i);
  if (explicitNum?.[1]) {
    return `Class ${Number(explicitNum[1])}`;
  }

  // 2. Ordinals like "12th", "11th", "10th", "1st".."9th"
  const ordinal = text.match(/\b(1[0-2]|[1-9])(?:st|nd|rd|th)\b/i);
  if (ordinal?.[1]) {
    return `Class ${Number(ordinal[1])}`;
  }

  // 3. "+2", "higher secondary", "hs"
  if (/(?:\+\s*2\b|\bhigher\s+secondary\b|\bh\.?s\.?\b)/i.test(text)) {
    return 'Class 12';
  }

  // 4. Word classes like "class twelve", "twelfth", "eleventh"
  const wordClass = text.match(
    /\b(?:class|std|grade)?\s*(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\b/i,
  );
  if (wordClass?.[1]) {
    const n = NUMBER_WORDS[wordClass[1].toLowerCase()];
    if (n) return `Class ${n}`;
  }

  // 5. Roman numerals preceded by class/std or standalone XII / XI
  const romanExplicit = text.match(
    /\b(?:class|std|grade)\s+(xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i)\b/i,
  );
  if (romanExplicit?.[1]) {
    return ROMAN_CLASS_MAP[romanExplicit[1].toLowerCase()] ?? null;
  }
  const romanUpper = text.match(/\b(XII|XI)\b/);
  if (romanUpper?.[1]) {
    return ROMAN_CLASS_MAP[romanUpper[1].toLowerCase()] ?? null;
  }

  // 6. Early years & competitive exams
  if (/\bnursery\b/i.test(text)) return 'Nursery';
  if (/\blkg\b/i.test(text)) return 'LKG';
  if (/\bukg\b/i.test(text)) return 'UKG';
  if (/\bjee\b/i.test(text)) return 'JEE';
  if (/\bneet\b/i.test(text)) return 'NEET';

  return null;
}

export function extractSubject(
  text: string,
  tutorSubjects: string[] = [],
): string | null {
  if (!text) return null;
  const lower = text.toLowerCase();

  for (const subj of tutorSubjects) {
    if (subj && lower.includes(subj.toLowerCase())) {
      return subj;
    }
  }
  for (const [pattern, canonical] of SUBJECT_ALIASES) {
    if (pattern.test(text)) {
      return canonical;
    }
  }
  return null;
}

export function collectConfirmedClasses(
  enquiry: { classLevel: string; admissionStatus: string },
  messages: ChatMessageForIntent[],
): string[] {
  const confirmed = new Set<string>();
  if (enquiry.admissionStatus === 'CONFIRMED' && enquiry.classLevel) {
    confirmed.add(enquiry.classLevel.trim().toLowerCase());
  }
  for (const m of messages) {
    if (m.senderName === 'TutorFinder System' && m.body) {
      if (/admission confirmed|new batch|seat s\d+/i.test(m.body)) {
        const cls = extractClassLevel(m.body);
        if (cls) confirmed.add(cls.toLowerCase());
      }
    }
  }
  return Array.from(confirmed);
}

export function analyzeAdmissionIntent(
  messages: ChatMessageForIntent[],
  enquiry: { classLevel: string; subject: string; admissionStatus: string },
  tutorSubjects: string[] = [],
): AdmissionIntentResult {
  const confirmedClasses = collectConfirmedClasses(enquiry, messages);
  const guardianMessages = messages.filter(
    (m) => m.senderName !== 'TutorFinder System' && m.senderRole !== 'TUTOR',
  );

  // Analyze the most recent 6 guardian messages, newest first
  const recent = guardianMessages.slice(-6).reverse();
  let best: AdmissionIntentResult = {
    hasNewClassIntent: false,
    suggestedClassLevel: null,
    suggestedSubject: null,
    confidence: 0,
    reason: '',
    confirmedClasses,
    hasPositiveAgreement: false,
    agreementTargetClass: null,
    agreementTargetSubject: null,
  };

  for (let i = 0; i < recent.length; i++) {
    const body = (recent[i]?.body ?? '').trim();
    if (!body) continue;

    const detectedClass = extractClassLevel(body);
    if (!detectedClass) continue;

    const classLower = detectedClass.toLowerCase();
    const alreadyConfirmed = confirmedClasses.includes(classLower);
    const sameAsInitialPending =
      enquiry.admissionStatus !== 'CONFIRMED' &&
      classLower === (enquiry.classLevel ?? '').trim().toLowerCase();

    if (alreadyConfirmed || sameAsInitialPending) {
      continue;
    }

    let score = 52; // Base score for naming a new/different class
    const reasons: string[] = [`Detected "${detectedClass}"`];

    // Recency boost: latest message gets +14, second latest +8
    if (i === 0) score += 14;
    else if (i === 1) score += 8;

    for (const [pattern, weight] of POSITIVE_INTENT_PATTERNS) {
      if (pattern.test(body)) {
        score += weight;
        if (weight > 0) reasons.push(`matched enrollment cue`);
      }
    }
    for (const [pattern, penalty] of NEGATIVE_INTENT_PATTERNS) {
      if (pattern.test(body)) {
        score += penalty;
      }
    }

    const detectedSubject =
      extractSubject(body, tutorSubjects) ?? enquiry.subject ?? null;
    if (extractSubject(body, tutorSubjects)) {
      score += 8;
      reasons.push(`subject "${detectedSubject}"`);
    }

    const clamped = Math.max(0, Math.min(99, score));
    if (clamped > best.confidence) {
      best = {
        ...best,
        hasNewClassIntent: clamped >= 58,
        suggestedClassLevel: detectedClass,
        suggestedSubject: detectedSubject,
        confidence: clamped,
        reason: reasons.slice(0, 3).join(' · '),
        confirmedClasses,
      };
    }
  }

  // Check if the latest non-system message is a positive agreement ("yes", "ok confirm", "agreed")
  const nonSystem = messages.filter((m) => m.senderName !== 'TutorFinder System');
  const latestMsg = nonSystem[nonSystem.length - 1];
  if (latestMsg?.body && isPositiveAgreementMessage(latestMsg.body)) {
    const explicitClass = extractClassLevel(latestMsg.body);
    const targetClass =
      explicitClass ??
      best.suggestedClassLevel ??
      (enquiry.admissionStatus !== 'CONFIRMED' ? enquiry.classLevel : null);
    if (targetClass && !confirmedClasses.includes(targetClass.toLowerCase())) {
      best.hasPositiveAgreement = true;
      best.agreementTargetClass = targetClass;
      best.agreementTargetSubject =
        extractSubject(latestMsg.body, tutorSubjects) ??
        best.suggestedSubject ??
        enquiry.subject ??
        null;
    }
  }

  return best;
}
