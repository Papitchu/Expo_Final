// Seating modes for reading spaces. Shared by the API (src/) and the web app (client/).
// Plain data and pure functions, no imports.
//
//   FIXED_SEAT    จองระบุที่นั่ง: people pick a numbered seat (A01…) in a zone.
//   FREE_SEATING  Walk-in / นั่งอิสระ: no seat numbers; bookings count against a capacity,
//                 the space's own or one walk-in zone's.
//   HYBRID        ผสม: fixed-seat zones and walk-in zones (each with its own capacity) in one space.
//
// Meeting rooms are booked whole and have no seating mode (null).

export const SEATING_MODES = ['FIXED_SEAT', 'FREE_SEATING', 'HYBRID'];

/** Zones are either fixed-seat or walk-in; a zone is never HYBRID. */
export const ZONE_MODES = ['FIXED_SEAT', 'FREE_SEATING'];

export const SEATING_MODE_TEXT = {
  FIXED_SEAT: { label: 'จองระบุที่นั่ง', en: 'Fixed seat', detail: 'ผู้ใช้เลือกที่นั่งตามหมายเลข เช่น A01 · จัดการโซนและผังที่นั่ง' },
  FREE_SEATING: { label: 'Walk-in / นั่งอิสระ', en: 'Free seating', detail: 'ไม่มีหมายเลขที่นั่ง · กำหนดความจุรวมของพื้นที่หรือของแต่ละโซน' },
  HYBRID: { label: 'Hybrid / ผสม', en: 'Hybrid', detail: 'มีทั้งโซนที่นั่งตามหมายเลขและโซน Walk-in ที่มีความจุของตัวเอง' },
};

export const isSeatingMode = (value) => SEATING_MODES.includes(value);
export const isZoneMode = (value) => ZONE_MODES.includes(value);

/** A space's mode; rows from before seating modes follow their category. */
export function seatingModeOf(space) {
  if (!space || space.category === 'meeting') return null;
  const stored = space.seatingMode ?? space.seating_mode;
  if (isSeatingMode(stored)) return stored;
  return space.category === 'coworking' ? 'FREE_SEATING' : 'FIXED_SEAT';
}

/** The default mode for a new space of a category. */
export const defaultSeatingMode = (category) => (category === 'meeting' ? null : category === 'coworking' ? 'FREE_SEATING' : 'FIXED_SEAT');

/** Numbered seats can be booked (FIXED_SEAT, and the fixed zones of HYBRID). */
export const usesSeats = (mode) => mode === 'FIXED_SEAT' || mode === 'HYBRID';

/** Walk-in zones are offered (FREE_SEATING and HYBRID). */
export const usesWalkInZones = (mode) => mode === 'FREE_SEATING' || mode === 'HYBRID';

/** A zone's mode: walk-in only when stored so and the space allows walk-in zones. */
export function zoneModeOf(zone, spaceMode) {
  if (spaceMode === 'FREE_SEATING') return 'FREE_SEATING';
  if (spaceMode === 'FIXED_SEAT') return 'FIXED_SEAT';
  return (zone?.seatingMode ?? zone?.seating_mode) === 'FREE_SEATING' ? 'FREE_SEATING' : 'FIXED_SEAT';
}
