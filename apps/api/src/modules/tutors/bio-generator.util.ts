export interface BioGeneratorInput {
  displayName?: string;
  qualification?: string;
  schooling?: string;
  yearsExperience?: number;
  subjects?: string[];
  classes?: string[];
  boards?: string[];
  teachingMode?: string;
  keyPoints?: string;
  tone?: 'professional' | 'warm' | 'concise';
}

function normalizePhrasing(raw: string): string {
  return raw
    .replace(/\btution\b/gi, 'tuition')
    .replace(/\ba\s+SDE\b/gi, 'an SDE')
    .replace(/\bSDE\b/g, 'Software Development Engineer (SDE)')
    .replace(/\bprogramming language\b/gi, 'programming languages')
    .replace(/\s+/g, ' ')
    .trim();
}

function rewritePoint(point: string): { label: string; sentence: string } {
  const clean = normalizePhrasing(point);
  const lower = clean.toLowerCase();

  if (/\b(pwc|google|microsoft|amazon|tcs|infosys|wipro|accenture|engineer|developer|sde|working|company|corporate)\b/i.test(lower)) {
    const roleHint = clean.replace(/^(as\s+an?\s+|i\s+am\s+|currently\s+)/i, '');
    return {
      label: 'Industry Perspective',
      sentence: `Brings real-world professional experience (${roleHint}), helping students connect textbook concepts with practical applications.`,
    };
  }

  if (/\b(programming|coding|python|java|c\+\+|javascript|computer|tech|software)\b/i.test(lower)) {
    return {
      label: 'Technical Depth',
      sentence: `Strong practical command in computing and logic — ${clean.charAt(0).toLowerCase()}${clean.slice(1).replace(/\.$/, '')}.`,
    };
  }

  if (/\b(student friendly|friendly|attention|engage|interactive|handle|patient|motivat)\b/i.test(lower)) {
    return {
      label: 'Teaching Style',
      sentence: `Creates a supportive, student-friendly learning environment focused on keeping learners engaged, attentive, and confident.`,
    };
  }

  if (/\b(topic|step by step|concept|mock|test|revision|doubt|notes|exam|syllabus)\b/i.test(lower)) {
    return {
      label: 'Structured Method',
      sentence: `Follows a structured topic-by-topic approach (${clean.replace(/\.$/, '')}) to ensure thorough syllabus mastery and exam readiness.`,
    };
  }

  const capitalized = clean.charAt(0).toUpperCase() + clean.slice(1).replace(/\.$/, '');
  return {
    label: 'Key Strength',
    sentence: `${capitalized}.`,
  };
}

export function buildDescriptiveTutorBio(dto: BioGeneratorInput): string {
  const subjects = dto.subjects?.length ? dto.subjects.join(', ') : 'core academic subjects';
  const classes = dto.classes?.length ? dto.classes.join(', ') : 'school students';
  const boards = dto.boards?.length ? dto.boards.join(', ') : 'CBSE & ICSE';
  const exp = Number(dto.yearsExperience) || 0;
  const expText =
    exp > 0 ? `${exp}+ years of teaching experience` : 'a strong academic foundation';
  const qualText = dto.qualification
    ? `${dto.qualification}${dto.schooling ? ` (${dto.schooling})` : ''}`
    : dto.schooling || 'qualified educator';
  const modeText =
    dto.teachingMode === 'HOME_VISIT'
      ? 'one-on-one home visits'
      : dto.teachingMode === 'TUTOR_LOCATION'
        ? 'structured sessions at my teaching location'
        : 'both home visits and sessions at my teaching location';
  const tone = dto.tone ?? 'professional';

  const intro =
    tone === 'warm'
      ? `<p>I am a dedicated home tutor with <strong>${qualText}</strong> and <strong>${expText}</strong>, passionate about helping ${classes} students excel in <strong>${subjects}</strong>.</p>`
      : tone === 'concise'
        ? `<p><strong>${qualText}</strong> · <strong>${expText}</strong>. Offering structured <strong>${subjects}</strong> tuition for ${classes} (${boards}) via ${modeText}.</p>`
        : `<p>Experienced educator with <strong>${qualText}</strong> and <strong>${expText}</strong>, specializing in <strong>${subjects}</strong> for ${classes} (${boards}).</p>`;

  const rawPoints = (dto.keyPoints ?? '')
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 1);

  const bulletMap = new Map<string, string>();
  for (const pt of rawPoints) {
    const rewritten = rewritePoint(pt);
    if (!bulletMap.has(rewritten.label)) {
      bulletMap.set(rewritten.label, rewritten.sentence);
    } else if (rewritten.label === 'Key Strength') {
      const existing = bulletMap.get(rewritten.label)!;
      bulletMap.set(rewritten.label, `${existing} ${rewritten.sentence}`);
    }
  }

  const bullets: string[] = [
    `<li><strong>Teaching Mode:</strong> Available for ${modeText}.</li>`,
  ];
  for (const [label, sentence] of bulletMap.entries()) {
    bullets.push(`<li><strong>${label}:</strong> ${sentence}</li>`);
  }
  if (bulletMap.size === 0) {
    bullets.push(
      `<li><strong>Focus:</strong> Concept clarity, regular practice, and consistent progress updates for parents.</li>`,
    );
  }

  return `${intro}<ul>${bullets.join('')}</ul>`;
}
