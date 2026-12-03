// Campus names are used for orientation. Parking zones, paths and permit assignments are fictional.
export const buildings = [
  { id: 'gibbs', name: 'Gibbs Hall', area: 'Central campus', point: [278, 104] },
  { id: 'mcn', name: 'McNair Hall', area: 'Engineering', point: [321, 154] },
  { id: 'dudley', name: 'Dudley Memorial Building', area: 'Central campus', point: [229, 146] },
  { id: 'bluford', name: 'F. D. Bluford Library', area: 'South campus', point: [284, 193] },
  { id: 'student', name: 'Student Center', area: 'South campus', point: [215, 190] },
  { id: 'marteena', name: 'Marteena Hall', area: 'North campus', point: [257, 70] },
] as const;

export type Permit = 'Commuter' | 'Residential' | 'Faculty / staff' | 'Visitor';
export const permits: Permit[] = ['Commuter', 'Residential', 'Faculty / staff', 'Visitor'];
export type Lot = {
  id: string; name: string; area: string; permits: Permit[]; driveOffset: number;
  parking: number; peak: number; point: readonly [number, number]; walks: number[];
};
export const lots: Lot[] = [
  { id: 'north', name: 'North Demo Lot', area: 'North campus', permits: ['Commuter', 'Visitor'], driveOffset: 2, parking: 3, peak: 2, point: [193, 72], walks: [330, 510, 390, 640, 500, 240] },
  { id: 'central', name: 'Central Demo Deck', area: 'Central campus', permits: ['Commuter', 'Faculty / staff'], driveOffset: 2, parking: 4, peak: 5, point: [343, 123], walks: [238, 165, 340, 390, 550, 390] },
  { id: 'west', name: 'West Demo Lot', area: 'West campus', permits: ['Commuter', 'Residential'], driveOffset: 0, parking: 3, peak: 1, point: [101, 167], walks: [710, 840, 510, 670, 405, 675] },
  { id: 'south', name: 'South Demo Lot', area: 'South campus', permits: ['Residential', 'Visitor', 'Faculty / staff'], driveOffset: 3, parking: 3, peak: 1, point: [330, 201], walks: [620, 365, 575, 245, 420, 750] },
];

export const origins = [
  { name: 'Downtown Greensboro', drive: 10, zone: 'downtown', aliases: ['downtown', 'downtown greensboro', '27401'] },
  { name: 'West Greensboro', drive: 19, zone: 'west', aliases: ['west greensboro', '27410', '27407'] },
  { name: 'North Greensboro', drive: 17, zone: 'north', aliases: ['north greensboro', '27455', '27408'] },
  { name: 'East Greensboro', drive: 12, zone: 'east', aliases: ['east greensboro', '27405'] },
  { name: 'High Point', drive: 29, zone: 'high-point', aliases: ['high point', '27260', '27262', '27265'] },
  { name: 'Winston-Salem', drive: 38, zone: 'winston-salem', aliases: ['winston-salem', 'winston salem'] },
  { name: 'Burlington', drive: 31, zone: 'burlington', aliases: ['burlington', '27215', '27217'] },
];
