import { analyzeAdmissionIntent, extractClassLevel } from './admission-intent.util';

describe('admission-intent.util', () => {
  it('detects Class 12 enrollment intent after Class 11 is already confirmed', () => {
    const enquiry = {
      classLevel: 'Class 11',
      subject: 'Computer Science',
      admissionStatus: 'CONFIRMED',
    };
    const messages = [
      {
        senderRole: 'TUTOR',
        senderName: 'TutorFinder System',
        body: 'Admission confirmed! Seat S1 (Class 11 Computer Science Batch) has been automatically booked.',
      },
      {
        senderRole: 'PARENT',
        senderName: 'Anubhab Nandi',
        body: 'Can we also book a seat for Class 12 Computer Science?',
      },
    ];

    const result = analyzeAdmissionIntent(messages, enquiry, ['Computer Science']);
    expect(result.hasNewClassIntent).toBe(true);
    expect(result.suggestedClassLevel).toBe('Class 12');
    expect(result.suggestedSubject).toBe('Computer Science');
    expect(result.confidence).toBeGreaterThanOrEqual(80);
  });

  it('ignores mentions of an already-confirmed class', () => {
    const enquiry = {
      classLevel: 'Class 11',
      subject: 'Maths',
      admissionStatus: 'CONFIRMED',
    };
    const messages = [
      {
        senderRole: 'PARENT',
        senderName: 'Parent',
        body: 'Thank you for confirming Class 11 Maths!',
      },
    ];

    const result = analyzeAdmissionIntent(messages, enquiry);
    expect(result.hasNewClassIntent).toBe(false);
    expect(result.suggestedClassLevel).toBeNull();
  });

  it('extracts class levels from ordinals, Roman numerals, and compact strings', () => {
    expect(extractClassLevel('Need tuition for 12th physics')).toBe('Class 12');
    expect(extractClassLevel('My brother is in class10')).toBe('Class 10');
    expect(extractClassLevel('Looking for XII board prep')).toBe('Class 12');
  });

  it('suppresses intent when the guardian explicitly cancels', () => {
    const enquiry = {
      classLevel: 'Class 11',
      subject: 'Maths',
      admissionStatus: 'CONFIRMED',
    };
    const messages = [
      {
        senderRole: 'PARENT',
        senderName: 'Parent',
        body: 'Actually cancel Class 12, not needed right now.',
      },
    ];

    const result = analyzeAdmissionIntent(messages, enquiry);
    expect(result.hasNewClassIntent).toBe(false);
  });

  it('detects positive agreement in chat for pending or newly discussed class', () => {
    const enquiry = {
      classLevel: 'Class 11',
      subject: 'Computer Science',
      admissionStatus: 'CONFIRMED',
    };
    const messages = [
      {
        senderRole: 'PARENT',
        senderName: 'Parent',
        body: 'Can we join Class 12 Computer Science?',
      },
      {
        senderRole: 'TUTOR',
        senderName: 'Tutor',
        body: 'Yes ok confirm',
      },
    ];

    const result = analyzeAdmissionIntent(messages, enquiry, ['Computer Science']);
    expect(result.hasPositiveAgreement).toBe(true);
    expect(result.agreementTargetClass).toBe('Class 12');
    expect(result.agreementTargetSubject).toBe('Computer Science');
  });
});
