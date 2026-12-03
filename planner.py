"""Sample campus data and the rules-based AggieRoute planner."""

from dataclasses import dataclass
from datetime import datetime, time, timedelta
from math import ceil, floor
from zoneinfo import ZoneInfo

CAMPUS_TZ = ZoneInfo("America/New_York")
WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
PERMITS = ("Commuter", "Residential", "Faculty / staff", "Visitor")
ORIGINS = {
    "Downtown Greensboro": 10,
    "West Greensboro": 19,
    "North Greensboro": 17,
    "East Greensboro": 12,
    "High Point": 29,
    "Winston-Salem": 38,
    "Burlington": 31,
}
BUILDINGS = {
    "Gibbs Hall": (278, 104),
    "McNair Hall": (321, 154),
    "Dudley Memorial Building": (229, 146),
    "F. D. Bluford Library": (284, 193),
    "Student Center": (215, 190),
    "Marteena Hall": (257, 70),
}


@dataclass(frozen=True)
class Lot:
    name: str
    permits: tuple[str, ...]
    drive_offset: int
    parking: int
    peak: int
    point: tuple[int, int]
    walk_meters: tuple[int, ...]
    path: tuple[tuple[int, int], ...]


# Fictional lot locations, permit rules and walking distances for the demo.
LOTS = (
    Lot("North Demo Lot", ("Commuter", "Visitor"), 2, 3, 2, (193, 72),
        (330, 510, 390, 640, 500, 240), ((207, 72), (212, 90))),
    Lot("Central Demo Deck", ("Commuter", "Faculty / staff"), 2, 4, 5, (343, 123),
        (238, 165, 340, 390, 550, 390), ((325, 123), (305, 124))),
    Lot("West Demo Lot", ("Commuter", "Residential"), 0, 3, 1, (101, 167),
        (710, 840, 510, 670, 405, 675), ((123, 168), (147, 148), (213, 147))),
    Lot("South Demo Lot", ("Residential", "Visitor", "Faculty / staff"), 3, 3, 1,
        (330, 201), (620, 365, 575, 245, 420, 750), ((310, 201), (290, 182))),
)


@dataclass(frozen=True)
class Trip:
    building: str = "Gibbs Hall"
    weekday: int = 0
    class_time: time = time(9)
    buffer: int = 10
    permit: str = "Commuter"
    drive: int = ORIGINS["Downtown Greensboro"]


@dataclass(frozen=True)
class Plan:
    lot: Lot
    drive: int
    parking: int
    walk: int
    buffer: int
    leave: int
    demand: int

    @property
    def travel(self):
        return self.drive + self.parking + self.walk

    @property
    def total(self):
        return self.travel + self.buffer

    @property
    def availability(self):
        return ("Usually has space", "Can fill around class time", "Often busy at this time")[self.demand]


def _parking_time(weekday, block, lot):
    weekday_factor = (1, 1.2, 1.2, 1.2, 0.75, 0, 0)[weekday]
    if 15 <= block < 21:
        demand_factor = 1
    elif block == 14 or 21 <= block < 25:
        demand_factor = 0.6
    else:
        demand_factor = 0
    return lot.parking + floor(lot.peak * weekday_factor * demand_factor + 0.5)


def recommend(trip):
    class_minute = 60 * trip.class_time.hour + trip.class_time.minute
    building_index = tuple(BUILDINGS).index(trip.building)
    plans = []
    for lot in LOTS:
        if trip.permit not in lot.permits:
            continue
        drive = trip.drive + lot.drive_offset
        walk = ceil(lot.walk_meters[building_index] / 1.3 / 60)
        parking_deadline = class_minute - walk - trip.buffer
        day = (trip.weekday + parking_deadline // 1440) % len(WEEKDAYS)
        parking = _parking_time(day, parking_deadline % 1440 // 30, lot)
        demand = 2 if parking >= 8 else int(parking >= 6)
        leave = class_minute - drive - parking - walk - trip.buffer
        plans.append(Plan(lot, drive, parking, walk, trip.buffer, leave, demand))
    return sorted(plans, key=lambda plan: (plan.total + plan.demand * 2, plan.demand))


def format_time(minutes):
    hours, remainder = divmod(minutes % 1440, 60)
    period = "AM" if hours < 12 else "PM"
    previous_day = " (previous day)" if minutes < 0 else ""
    return f"{hours % 12 or 12}:{remainder:02d} {period}{previous_day}"


def next_class(trip, now):
    now = now.astimezone(CAMPUS_TZ)
    day = now.date() + timedelta(days=(trip.weekday - now.weekday()) % len(WEEKDAYS))
    class_at = datetime.combine(day, trip.class_time, CAMPUS_TZ)
    if class_at < now:
        class_at += timedelta(days=7)
    return class_at
