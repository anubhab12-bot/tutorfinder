import { ConfigService } from '@nestjs/config';
import { UserRole } from '@tutorfinder/contracts';
import { Request } from 'express';
import { signJwt } from '../auth/crypto.util';
import { TutorsController } from './tutors.controller';

describe('TutorsController privacy boundaries', () => {
  const secret = 'test-access-secret';

  const makeReq = (userId: string, role: UserRole): Request => {
    const token = signJwt(
      { sub: userId, email: `${userId}@gmail.com`, role, type: 'access' },
      secret,
      900,
    );
    return {
      headers: { authorization: `Bearer ${token}` },
    } as unknown as Request;
  };

  const makeTutorDoc = (id: string, userId: string) => ({
    _id: id,
    userId,
    displayName: 'Test Tutor',
    profilePhotoUrl: 'https://example.com/photo.jpg',
    bio: '<p>Personal bio with schooling</p>',
    schooling: 'Some School',
    qualifications: ['B.Tech'],
    yearsExperience: 3,
    commitment: 'PART_TIME',
    partTimeOccupation: 'SOFTWARE_ENGINEER',
    customJobTitle: 'Developer',
    subjects: ['Mathematics'],
    classes: ['Class 10'],
    boards: ['CBSE'],
    languages: ['English'],
    arrangements: ['HOME_VISIT'],
    batchSizes: ['SMALL_GROUP'],
    batchGenderMode: 'CO_ED',
    availableTimeSlots: ['5-7 PM'],
    fees: [{ amount: 2000, billingUnit: 'MONTHLY', isActive: true }],
    batches: [],
    areaLabel: 'Belgharia, 700056',
    publicApproxLocation: { type: 'Point', coordinates: [88.38, 22.66] },
    serviceRadiusKm: 3,
    availableDays: ['Mon, Thu'],
    ratingAverage: 4.5,
    ratingCount: 3,
    phoneOptIn: true,
  });

  const makeController = (doc: ReturnType<typeof makeTutorDoc>) => {
    const lean = jest.fn().mockResolvedValue([doc]);
    const limit = jest.fn().mockReturnValue({ lean });
    const tutorModel = {
      findOne: jest.fn().mockResolvedValue(doc),
      find: jest.fn().mockReturnValue({ limit }),
    };
    const config = {
      get: jest.fn().mockReturnValue(secret),
    } as unknown as ConfigService;

    return {
      controller: new TutorsController(tutorModel as never, config),
    };
  };

  it('redacts personal details while keeping non-personal summary when a tutor views another tutor', async () => {
    const { controller } = makeController(makeTutorDoc('tut-2', 'user-tutor-2'));
    const req = makeReq('user-tutor-1', UserRole.TUTOR);

    const res = await controller.getPublicProfile(req, 'tut-2');
    expect(res.id).toBe('tut-2');
    expect(res.isPeerRedacted).toBe(true);
    expect(res.profilePhotoUrl).toBe('');
    expect(res.bio).toBe('');
    expect(res.schooling).toBe('');
    expect(res.qualifications).toEqual([]);
    expect(res.customJobTitle).toBe('');
    expect(res.areaLabel).toBe('Nearby area');
    // Non-personal details remain visible
    expect(res.subjects).toEqual(['Mathematics']);
    expect(res.classes).toEqual(['Class 10']);
    expect(res.yearsExperience).toBe(3);
  });

  it('allows a tutor to view their own full personal profile', async () => {
    const { controller } = makeController(makeTutorDoc('tut-1', 'user-tutor-1'));
    const req = makeReq('user-tutor-1', UserRole.TUTOR);

    const res = await controller.getPublicProfile(req, 'tut-1');
    expect(res.id).toBe('tut-1');
    expect(res.isPeerRedacted).toBe(false);
    expect(res.bio).toBe('<p>Personal bio with schooling</p>');
    expect(res.schooling).toBe('Some School');
  });

  it('allows a parent to view full public tutor details', async () => {
    const { controller } = makeController(makeTutorDoc('tut-2', 'user-tutor-2'));
    const req = makeReq('user-parent-1', UserRole.PARENT);

    const res = await controller.getPublicProfile(req, 'tut-2');
    expect(res.id).toBe('tut-2');
    expect(res.isPeerRedacted).toBe(false);
    expect(res.schooling).toBe('Some School');
  });

  it('redacts other tutors personal details in findNearby for tutor callers', async () => {
    const { controller } = makeController(makeTutorDoc('tut-2', 'user-tutor-2'));
    const req = makeReq('user-tutor-1', UserRole.TUTOR);

    const res = await controller.findNearby(req, '22.66', '88.38');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].isPeerRedacted).toBe(true);
    expect(res.items[0].bio).toBe('');
    expect(res.items[0].schooling).toBe('');
    expect(res.items[0].subjects).toEqual(['Mathematics']);
  });
});
