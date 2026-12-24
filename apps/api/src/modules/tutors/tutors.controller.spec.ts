import { ForbiddenException } from '@nestjs/common';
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
    profilePhotoUrl: '',
    bio: '<p>Bio</p>',
    schooling: 'Some School',
    qualifications: ['B.Tech'],
    yearsExperience: 3,
    commitment: 'FULL_TIME',
    partTimeOccupation: null,
    customJobTitle: '',
    subjects: ['Mathematics'],
    classes: ['Class 10'],
    boards: ['CBSE'],
    languages: ['English'],
    arrangements: ['HOME_VISIT'],
    batchSizes: ['SMALL_GROUP'],
    batchGenderMode: 'CO_ED',
    availableTimeSlots: [],
    fees: [{ amount: 2000, billingUnit: 'MONTHLY', isActive: true }],
    batches: [],
    areaLabel: 'Belgharia',
    publicApproxLocation: { type: 'Point', coordinates: [88.38, 22.66] },
    serviceRadiusKm: 3,
    availableDays: [],
    ratingAverage: 4.5,
    ratingCount: 3,
    phoneOptIn: false,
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
      tutorModel,
    };
  };

  it('forbids a tutor from viewing another tutor profile details', async () => {
    const { controller } = makeController(makeTutorDoc('tut-2', 'user-tutor-2'));
    const req = makeReq('user-tutor-1', UserRole.TUTOR);

    await expect(controller.getPublicProfile(req, 'tut-2')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows a tutor to view their own profile', async () => {
    const { controller } = makeController(makeTutorDoc('tut-1', 'user-tutor-1'));
    const req = makeReq('user-tutor-1', UserRole.TUTOR);

    const res = await controller.getPublicProfile(req, 'tut-1');
    expect(res.id).toBe('tut-1');
    expect(res.userId).toBe('user-tutor-1');
  });

  it('allows a parent to view a tutor profile', async () => {
    const { controller } = makeController(makeTutorDoc('tut-2', 'user-tutor-2'));
    const req = makeReq('user-parent-1', UserRole.PARENT);

    const res = await controller.getPublicProfile(req, 'tut-2');
    expect(res.id).toBe('tut-2');
  });

  it('scopes findNearby to only the calling tutor userId when role is TUTOR', async () => {
    const { controller, tutorModel } = makeController(
      makeTutorDoc('tut-1', 'user-tutor-1'),
    );
    const req = makeReq('user-tutor-1', UserRole.TUTOR);

    await controller.findNearby(req, '22.66', '88.38');
    expect(tutorModel.find).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-tutor-1' }),
    );
  });
});
