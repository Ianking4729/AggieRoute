import { buildings, lots, origins, type Lot, type Permit } from './campus';

export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export type Trip = { building: string; weekday: number; time: string; buffer: number; permit: Permit; drive: number; zone: string };
export type Plan = {
  lot: Lot; drive: number; search: number; walk: number; buffer: number; total: number;
  travel: number; leave: number; availability: string; demand: number;
};
export type Prediction = { plans: Plan[]; confidence: 'High' | 'Medium' | 'Low'; source: string };
export type Predictor = (trip: Trip) => Prediction | undefined;

export const defaultTrip: Trip = {
  building: 'gibbs', weekday: 1, time: '09:00', buffer: 10, permit: 'Commuter',
  drive: origins[0].drive, zone: origins[0].zone,
};

export function minutes(time: string) {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
}

export function clock(value: number) {
  const wrapped = ((value % 1440) + 1440) % 1440;
  return {
    time: `${Math.floor(wrapped / 60) % 12 || 12}:${String(wrapped % 60).padStart(2, '0')}`,
    period: wrapped < 720 ? 'AM' : 'PM',
    previousDay: value < 0,
  };
}

export function formatClock(value: number) {
  const { time, period, previousDay } = clock(value);
  return `${time} ${period}${previousDay ? ' (previous day)' : ''}`;
}

export function resolveOrigin(value: string) {
  const normalized = value.trim().toLowerCase();
  return origins.find(origin => origin.aliases.some(alias =>
    normalized === alias || (alias.length === 5 && /^\d+$/.test(alias) && normalized.split(/\W+/).includes(alias))
  ));
}

function driveTime(trip: Trip, lot: Lot) {
  return trip.drive + lot.driveOffset;
}

function walkTime(buildingIndex: number, lot: Lot) {
  return Math.ceil(lot.walks[buildingIndex] / 1.3 / 60);
}

function parkingTime(weekday: number, arrivalBlock: number, lot: Lot) {
  const weekdayFactor = [0, 1, 1.2, 1.2, 1.2, 0.75, 0][weekday];
  const demand = arrivalBlock >= 15 && arrivalBlock < 21 ? 1 :
    arrivalBlock === 14 || (arrivalBlock >= 21 && arrivalBlock < 25) ? 0.6 : 0;
  return lot.parking + Math.round(lot.peak * weekdayFactor * demand);
}

function rules(trip: Trip): Prediction {
  const target = minutes(trip.time);
  const building = buildings.findIndex(item => item.id === trip.building);
  const plans = lots.filter(lot => lot.permits.includes(trip.permit)).map(lot => {
    const drive = driveTime(trip, lot);
    const walk = walkTime(building, lot);
    const parkingDeadline = target - walk - trip.buffer;
    const block = Math.floor(((parkingDeadline % 1440 + 1440) % 1440) / 30);
    const day = (trip.weekday + (parkingDeadline < 0 ? 6 : 0)) % 7;
    const search = parkingTime(day, block, lot);
    const demand = search >= 8 ? 2 : search >= 6 ? 1 : 0;
    const travel = drive + search + walk;
    const total = travel + trip.buffer;
    return {
      lot, drive, search, walk, buffer: trip.buffer, total, travel, leave: Math.floor(target - total),
      availability: ['Usually has space', 'Can fill around class time', 'Often busy at this time'][demand],
      demand,
    };
  }).sort((a, b) => a.total + a.demand * 2 - (b.total + b.demand * 2) || a.demand - b.demand);
  return { plans, confidence: 'Low', source: 'Layer 1 · Rules-based' };
}

export function predict(trip: Trip, model?: Predictor): Prediction {
  try {
    const estimate = model?.(trip);
    if (estimate && estimate.confidence !== 'Low' && estimate.plans.length) return estimate;
  } catch {
    // Keep the rules available when an optional prediction provider fails.
  }
  return rules(trip);
}

export function classDate(trip: Trip, now = new Date()) {
  const date = new Date(now);
  date.setHours(Math.floor(minutes(trip.time) / 60), minutes(trip.time) % 60, 0, 0);
  date.setDate(date.getDate() + (trip.weekday - now.getDay() + 7) % 7);
  if (date < now) date.setDate(date.getDate() + 7);
  return date;
}

export function datetimeInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
