import {
  computeRankingScore,
  fuzzCoordinate,
  haversineDistanceKm,
} from './ranking.util';

describe('ranking.util', () => {
  it('fuzzes coordinates to ~300m grid so exact address is not exposed', () => {
    const fuzzed = fuzzCoordinate(22.57264);
    expect(fuzzed).toBeCloseTo(22.572, 2);
  });

  it('calculates haversine distance accurately', () => {
    const km = haversineDistanceKm(22.5726, 88.3639, 22.585, 88.41);
    expect(km).toBeGreaterThan(4);
    expect(km).toBeLessThan(6);
  });

  it('scores higher for exact match, closer distance, more experience, and within budget', () => {
    const strong = computeRankingScore({
      subjectClassMatch: 1,
      distanceKm: 1,
      maxRadiusKm: 10,
      yearsExperience: 9,
      feeAmount: 3000,
      budgetMax: 4000,
      availabilityMatch: 1,
    });
    const weak = computeRankingScore({
      subjectClassMatch: 0.5,
      distanceKm: 9,
      maxRadiusKm: 10,
      yearsExperience: 1,
      feeAmount: 5500,
      budgetMax: 4000,
      availabilityMatch: 0.2,
    });
    expect(strong).toBeGreaterThan(weak);
    expect(strong).toBeLessThanOrEqual(100);
    expect(weak).toBeGreaterThanOrEqual(0);
  });
});
