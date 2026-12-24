import {
  TutorBatchLike,
  inferNextClassLevel,
  promoteSeatToNextClass,
} from './seat-promotion.util';

describe('seat-promotion.util', () => {
  it('infers next class level from Class 11 to Class 12', () => {
    expect(inferNextClassLevel('Class 11', 'Morning Batch')).toBe('Class 12');
    expect(inferNextClassLevel('', 'class10 batch 2')).toBe('Class 11');
    expect(inferNextClassLevel('UKG', '')).toBe('Class 1');
  });

  it('carries over a student from Class 11 into an existing Class 12 batch and frees the Class 11 seat', () => {
    const batches: TutorBatchLike[] = [
      {
        batchId: 'b11',
        batchName: 'Class 11 Batch',
        classLevel: 'Class 11',
        daysPerWeek: 2,
        scheduleDays: 'Mon, Thu · 6:00 PM',
        bookingStartDate: '2026-01-01',
        carryoverCount: 0,
        newSeatsToAdd: 5,
        bookedSeats: [
          {
            seatNumber: 1,
            parentUserId: 'parent-1',
            studentName: 'Anubhab Nandi',
            bookedAt: new Date('2026-01-05'),
          },
        ],
      },
      {
        batchId: 'b12',
        batchName: 'Class 12 Batch',
        classLevel: 'Class 12',
        daysPerWeek: 2,
        scheduleDays: 'Tue, Fri · 6:00 PM',
        bookingStartDate: '2026-12-01',
        carryoverCount: 2,
        newSeatsToAdd: 4,
        bookedSeats: [],
      },
    ];

    const res = promoteSeatToNextClass(batches, 'b11', 1);

    expect(res.createdNewBatch).toBe(false);
    expect(res.targetBatchName).toBe('Class 12 Batch');
    expect(res.assignedSeatNumber).toBe(3); // carryoverCount (2) + 1
    expect(batches[0].bookedSeats).toHaveLength(0);
    expect(batches[1].bookedSeats).toHaveLength(1);
    expect(batches[1].bookedSeats[0].studentName).toBe('Anubhab Nandi');
  });

  it('auto-creates a Class 12 batch if none exists yet', () => {
    const batches: TutorBatchLike[] = [
      {
        batchId: 'b11',
        batchName: 'Class 11 Batch',
        classLevel: 'Class 11',
        daysPerWeek: 3,
        scheduleDays: 'Mon, Wed, Fri · 5:00 PM',
        bookingStartDate: '2026-01-01',
        carryoverCount: 0,
        newSeatsToAdd: 5,
        bookedSeats: [
          {
            seatNumber: 2,
            parentUserId: 'parent-2',
            studentName: 'Riya Sen',
            bookedAt: new Date('2026-01-05'),
          },
        ],
      },
    ];

    const res = promoteSeatToNextClass(batches, 'b11', 2, {
      today: '2026-12-24',
    });

    expect(res.createdNewBatch).toBe(true);
    expect(res.nextClassLevel).toBe('Class 12');
    expect(res.assignedSeatNumber).toBe(1);
    expect(batches).toHaveLength(2);
    expect(batches[1].classLevel).toBe('Class 12');
    expect(batches[1].bookedSeats[0].studentName).toBe('Riya Sen');
  });

  it('keeps source seat when guardian responds YES to scheduled carryover poll and books exact count of YES seats', () => {
    const batches: TutorBatchLike[] = [
      {
        batchId: 'b11',
        batchName: 'Class 11 Batch',
        classLevel: 'Class 11',
        daysPerWeek: 2,
        scheduleDays: 'Mon, Thu · 6:00 PM',
        bookingStartDate: '2026-01-01',
        carryoverCount: 0,
        newSeatsToAdd: 5,
        bookedSeats: [
          {
            seatNumber: 1,
            parentUserId: 'p1',
            studentName: 'Student A',
            bookedAt: new Date(),
          },
          {
            seatNumber: 2,
            parentUserId: 'p2',
            studentName: 'Student B',
            bookedAt: new Date(),
          },
        ],
      },
    ];

    const r1 = promoteSeatToNextClass(batches, 'b11', 1, { keepSourceSeat: true });
    const r2 = promoteSeatToNextClass(batches, 'b11', 2, { keepSourceSeat: true });

    expect(batches[0].bookedSeats).toHaveLength(2);
    expect(batches[1].bookedSeats).toHaveLength(2);
    expect(r1.assignedSeatNumber).toBe(1);
    expect(r2.assignedSeatNumber).toBe(2);
  });
});
