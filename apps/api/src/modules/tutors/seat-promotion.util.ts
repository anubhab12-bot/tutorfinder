import { randomUUID } from 'crypto';

export interface BookedSeatLike {
  seatNumber: number;
  parentUserId: string;
  studentName: string;
  bookedAt: Date;
}

export interface TutorBatchLike {
  batchId: string;
  batchName: string;
  classLevel?: string;
  daysPerWeek: number;
  scheduleDays: string;
  bookingStartDate: string;
  tuitionStartDate?: string;
  milestone50Notified?: boolean;
  milestoneFullNotified?: boolean;
  carryoverCount: number;
  newSeatsToAdd: number;
  bookedSeats: BookedSeatLike[];
  announcements?: unknown[];
  waitlistUserIds?: string[];
}

export interface PromoteSeatResult {
  batches: TutorBatchLike[];
  studentName: string;
  parentUserId: string;
  fromBatchName: string;
  targetBatchName: string;
  assignedSeatNumber: number;
  nextClassLevel: string;
  createdNewBatch: boolean;
}

export function inferNextClassLevel(
  classLevel?: string,
  batchName?: string,
): string {
  const source = `${classLevel ?? ''} ${batchName ?? ''}`.trim();
  const numMatch = source.match(/\b(?:class|std|grade)?\s*(1[0-2]|[1-9])\b/i)
    ?? source.match(/\bclass(1[0-2]|[1-9])\b/i);
  if (numMatch?.[1]) {
    const n = Number(numMatch[1]);
    if (n < 12) return `Class ${n + 1}`;
    return 'Competitive / UG';
  }
  if (/\bnursery\b/i.test(source)) return 'LKG';
  if (/\blkg\b/i.test(source)) return 'UKG';
  if (/\bukg\b/i.test(source)) return 'Class 1';
  return 'Class 12';
}

export function promoteSeatToNextClass(
  batches: TutorBatchLike[],
  fromBatchId: string,
  seatNumber: number,
  options?: {
    targetBatchId?: string;
    targetClassLevel?: string;
    today?: string;
    keepSourceSeat?: boolean;
  },
): PromoteSeatResult {
  const fromBatch = batches.find((b) => b.batchId === fromBatchId);
  if (!fromBatch) {
    throw new Error('Source batch not found.');
  }

  const seatIdx = (fromBatch.bookedSeats ?? []).findIndex(
    (s) => s.seatNumber === seatNumber,
  );
  if (seatIdx === -1) {
    throw new Error(`Seat S${seatNumber} is not booked in ${fromBatch.batchName}.`);
  }

  const movingSeat = options?.keepSourceSeat
    ? fromBatch.bookedSeats[seatIdx]
    : fromBatch.bookedSeats.splice(seatIdx, 1)[0];
  const nextClassLevel =
    options?.targetClassLevel?.trim() ||
    inferNextClassLevel(fromBatch.classLevel, fromBatch.batchName);
  const nextLower = nextClassLevel.toLowerCase();
  const nextCompact = nextLower.replace(/\s+/g, '');

  let targetBatch = options?.targetBatchId
    ? batches.find((b) => b.batchId === options.targetBatchId)
    : batches.find((b) => {
        if (b.batchId === fromBatchId) return false;
        const lvl = (b.classLevel ?? '').trim().toLowerCase();
        if (lvl) return lvl === nextLower || lvl.replace(/\s+/g, '') === nextCompact;
        const nameLower = b.batchName.toLowerCase();
        return (
          nameLower.includes(nextLower) ||
          nameLower.replace(/\s+/g, '').includes(nextCompact)
        );
      });

  let createdNewBatch = false;
  let assignedSeatNumber = 1;

  if (targetBatch) {
    const existingSeat = (targetBatch.bookedSeats ?? []).find(
      (s) => s.parentUserId === movingSeat.parentUserId,
    );
    if (existingSeat) {
      assignedSeatNumber = existingSeat.seatNumber;
    } else {
      const taken = new Set(
        (targetBatch.bookedSeats ?? []).map((s) => s.seatNumber),
      );
      const minSeat = targetBatch.carryoverCount + 1;
      const maxSeat = targetBatch.carryoverCount + targetBatch.newSeatsToAdd;
      let freeSeat: number | null = null;
      for (let s = minSeat; s <= maxSeat; s++) {
        if (!taken.has(s)) {
          freeSeat = s;
          break;
        }
      }
      if (freeSeat === null) {
        // Expand batch capacity by 1 so the promoted carryover student always gets a seat
        targetBatch.newSeatsToAdd += 1;
        freeSeat = targetBatch.carryoverCount + targetBatch.newSeatsToAdd;
      }
      assignedSeatNumber = freeSeat;
      targetBatch.bookedSeats.push({
        seatNumber: assignedSeatNumber,
        parentUserId: movingSeat.parentUserId,
        studentName: movingSeat.studentName,
        bookedAt: new Date(),
      });
    }
  } else {
    createdNewBatch = true;
    const today = options?.today ?? new Date().toISOString().slice(0, 10);
    targetBatch = {
      batchId: randomUUID(),
      batchName: `${nextClassLevel} Carryover Batch`,
      classLevel: nextClassLevel,
      daysPerWeek: fromBatch.daysPerWeek,
      scheduleDays: fromBatch.scheduleDays,
      bookingStartDate: today,
      tuitionStartDate: '',
      milestone50Notified: false,
      milestoneFullNotified: false,
      carryoverCount: 0,
      newSeatsToAdd: Math.max(5, fromBatch.newSeatsToAdd),
      bookedSeats: [
        {
          seatNumber: 1,
          parentUserId: movingSeat.parentUserId,
          studentName: movingSeat.studentName,
          bookedAt: new Date(),
        },
      ],
      announcements: [],
      waitlistUserIds: [],
    };
    batches.push(targetBatch);
  }

  return {
    batches,
    studentName: movingSeat.studentName,
    parentUserId: movingSeat.parentUserId,
    fromBatchName: fromBatch.batchName,
    targetBatchName: targetBatch.batchName,
    assignedSeatNumber,
    nextClassLevel,
    createdNewBatch,
  };
}
