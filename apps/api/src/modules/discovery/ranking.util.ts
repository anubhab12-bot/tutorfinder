/**
 * Pure geospatial & ranking helpers (GEO-001, GEO-002, GEO-003).
 * No framework or database dependencies — easy to unit test cleanly.
 */

export function fuzzCoordinate(value: number): number {
  // Deterministic ~300 m grid rounding to prevent exact address exposure (BR-008)
  return Math.round(value / 0.003) * 0.003;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Number((r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export interface RankingInput {
  subjectClassMatch: number; // 0–1
  distanceKm: number;
  maxRadiusKm: number;
  yearsExperience: number;
  feeAmount?: number | null;
  budgetMax?: number | null;
  availabilityMatch?: number | null; // 0–1 or null when omitted
}

export interface RankingWeights {
  subjectClass: number;
  distance: number;
  experience: number;
  fee: number;
  availability: number;
}

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  subjectClass: 0.3,
  distance: 0.2,
  experience: 0.2,
  fee: 0.15,
  availability: 0.15,
};

export function computeRankingScore(
  input: RankingInput,
  weights: RankingWeights = DEFAULT_RANKING_WEIGHTS,
): number {
  const sSubj = Math.max(0, Math.min(1, input.subjectClassMatch));
  const sDist =
    input.maxRadiusKm > 0
      ? Math.max(0, Math.min(1, 1 - input.distanceKm / input.maxRadiusKm))
      : 0.5;
  const sExp = Math.max(0, Math.min(1, input.yearsExperience / 10));

  let sFee = 0.5; // Neutral when budget filter is omitted
  if (input.budgetMax != null && input.budgetMax > 0 && input.feeAmount != null) {
    if (input.feeAmount <= input.budgetMax) {
      sFee = 1;
    } else if (input.feeAmount >= input.budgetMax * 1.25) {
      sFee = 0;
    } else {
      sFee = 1 - (input.feeAmount - input.budgetMax) / (input.budgetMax * 0.25);
    }
  }

  const sAvail =
    input.availabilityMatch != null
      ? Math.max(0, Math.min(1, input.availabilityMatch))
      : 0.5; // Neutral when availability filter is omitted

  const score =
    100 *
    (weights.subjectClass * sSubj +
      weights.distance * sDist +
      weights.experience * sExp +
      weights.fee * sFee +
      weights.availability * sAvail);

  return Number(score.toFixed(1));
}
