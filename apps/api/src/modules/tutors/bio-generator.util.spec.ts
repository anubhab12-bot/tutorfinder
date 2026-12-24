import { buildDescriptiveTutorBio } from './bio-generator.util';

describe('buildDescriptiveTutorBio', () => {
  it('rewrites raw tutor highlights into descriptive, grammatical bullets', () => {
    const html = buildDescriptiveTutorBio({
      qualification: 'B.Tech / B.E.',
      yearsExperience: 3,
      subjects: ['Computer Science', 'Mathematics'],
      classes: ['Class 9', 'Class 10'],
      boards: ['CBSE', 'ICSE'],
      teachingMode: 'TUTOR_LOCATION',
      keyPoints:
        'Student friendly, topic to topic tution, as a SDE I can teach computer, Know 5 different programming language, working in PwC',
    });

    expect(html).not.toContain('tution');
    expect(html).toContain('Industry Perspective');
    expect(html).toContain('Teaching Style');
    expect(html).toContain('Structured Method');
    expect(html).toContain('Software Development Engineer (SDE)');
  });
});
