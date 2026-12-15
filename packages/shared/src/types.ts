/** Calendar date as `YYYY-MM-DD`, in the user's own timezone. */
export type DateKey = string;

export type Flow = 'none' | 'spotting' | 'light' | 'medium' | 'heavy';

export type PeriodEntry = { startDate: DateKey; endDate: DateKey | null };

export type CycleDefaults = { cycleLength: number; periodLength: number };

export type CycleStats = {
  /** Every gap between consecutive starts, including ones excluded from averages. */
  cycleLengths: number[];
  averageCycleLength: number;
  averagePeriodLength: number | null;
  shortest: number;
  longest: number;
  stdDev: number;
};

export type Prediction = {
  nextStart: DateKey;
  earliest: DateKey;
  latest: DateKey;
  periodEnd: DateKey;
  confidence: 'low' | 'medium' | 'high';
};
