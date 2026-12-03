"""Streamlit entry point for the AggieRoute demo."""

import json
from dataclasses import dataclass, replace
from datetime import UTC, datetime, time, timedelta
from uuid import uuid4

import streamlit as st

from campus_map import walk_map
from planner import (
    BUILDINGS, CAMPUS_TZ, ORIGINS, PERMITS, WEEKDAYS, Plan, Trip, format_time,
    next_class, recommend,
)

CUSTOM_ORIGIN = "Enter my own drive estimate"


@dataclass
class TripRecord:
    id: str
    trip: Trip
    plan: Plan
    class_at: datetime
    started_at: datetime
    sample: bool = False
    skipped: bool = False
    feedback: dict | None = None


def campus_time():
    return datetime.now(CAMPUS_TZ)


def date_label(value):
    return value.strftime("%a, %b %d at %I:%M %p ET")


def trip_form():
    st.subheader("Trip details")
    origin = st.selectbox("Starting area", (*ORIGINS, CUSTOM_ORIGIN))
    with st.form("trip_details", border=False):
        if origin == CUSTOM_ORIGIN:
            drive = st.number_input("Estimated drive to campus (min)", min_value=1, max_value=720, value=15)
        else:
            drive = ORIGINS[origin]
        building = st.selectbox("Class building", tuple(BUILDINGS))
        day_column, time_column = st.columns(2)
        with day_column:
            weekday = st.selectbox("Class day", WEEKDAYS)
        with time_column:
            starts = st.time_input("Class starts (ET)", value=time(9), step=60)
        permit = st.selectbox("Parking permit", PERMITS)
        buffer = st.slider("Arrival buffer (min)", min_value=0, max_value=30, value=10)
        if st.form_submit_button("Get my leave-by time", type="primary", width="stretch"):
            st.session_state.trip = Trip(building, WEEKDAYS.index(weekday), starts, buffer, permit, drive)
            st.session_state.selected_lot = recommend(st.session_state.trip)[0].lot.name
            st.session_state.pop("trip_message", None)


def trip_result(trip):
    st.subheader("Your commute plan")
    plans = recommend(trip)
    by_lot = {plan.lot.name: plan for plan in plans}
    best = plans[0].lot.name
    selected = st.selectbox(
        "Parking plan", tuple(by_lot), key="selected_lot",
        format_func=lambda name: f"{name} · Recommended" if name == best else name,
    )
    plan = by_lot[selected]
    with st.container(border=True):
        st.metric("Leave by (ET)", format_time(plan.leave))
        st.write(f"**{plan.lot.name}** · {plan.availability}")
        drive, parking, walk, buffer = st.columns(4)
        drive.metric("Drive", f"{plan.drive} min")
        parking.metric("Find parking", f"{plan.parking} min")
        walk.metric("Walk", f"{plan.walk} min")
        buffer.metric("Buffer", f"{plan.buffer} min")
        class_time = format_time(trip.class_time.hour * 60 + trip.class_time.minute)
        st.write(f"Leave **{plan.total} min** before **{WEEKDAYS[trip.weekday]} at {class_time}** "
                 f"to arrive **{plan.buffer} min** early.")
        st.caption("Low confidence · Layer 1 rules-based estimates")
        now = campus_time()
        class_at = next_class(trip, now)
        started = any(
            record.trip == trip and record.plan.lot == plan.lot and record.class_at == class_at
            for record in st.session_state.records
            if not record.sample
        )
        if st.button("Start this trip", disabled=started):
            st.session_state.records.insert(0, TripRecord(uuid4().hex, trip, plan, class_at, now))
            st.session_state.trip_message = f"Trip started. Feedback opens {date_label(class_at)}."
            st.rerun()
        if started and st.session_state.get("trip_message"):
            st.success(st.session_state.trip_message)

    st.subheader("Compare eligible lots")
    st.dataframe(
        [
            {
                "Lot": item.lot.name,
                "Leave by (ET)": format_time(item.leave),
                "Walk (min)": item.walk,
                "Availability": item.availability,
            }
            for item in plans
        ],
        hide_index=True, width="stretch",
    )
    st.subheader("Campus walk")
    st.image(
        walk_map(plan, trip.building), width="stretch",
        caption=f"{plan.walk} min walk from {plan.lot.name} (P) to {trip.building} (C) · Schematic route",
    )


def sample_trip(now):
    class_at = datetime.combine(now.date() - timedelta(days=1), time(9), CAMPUS_TZ)
    trip = replace(Trip(), weekday=class_at.weekday())
    plan = recommend(trip)[0]
    return TripRecord(
        uuid4().hex, trip, plan, class_at, class_at - timedelta(minutes=plan.total), sample=True,
    )


def feedback_form(record, now):
    st.write(f"**{record.trip.building}** · {date_label(record.class_at)}")
    depart = record.started_at
    arrive = record.class_at - timedelta(minutes=4) if record.sample else record.class_at
    lots = [plan.lot.name for plan in recommend(record.trip)]
    with st.form(f"feedback_{record.id}"):
        st.markdown("**When did you leave?**")
        day_column, time_column = st.columns(2)
        leave_day = day_column.date_input("Departure date (ET)", value=depart.date())
        leave_time = time_column.time_input("Departure time (ET)", value=depart.time(), step=60)
        parked = st.selectbox("Where did you park?", (*lots, "Somewhere else"), index=lots.index(record.plan.lot.name))
        first_full = st.radio("Was your first-choice lot full?", ("Yes", "No"), index=1 if record.sample else None, horizontal=True)
        st.markdown("**When did you reach class?**")
        day_column, time_column = st.columns(2)
        arrive_day = day_column.date_input("Arrival date (ET)", value=arrive.date())
        arrive_time = time_column.time_input("Arrival time (ET)", value=arrive.time(), step=60)
        save_column, skip_column = st.columns(2)
        save = save_column.form_submit_button("Save feedback", type="primary")
        skip = skip_column.form_submit_button("Skip feedback")

    if skip:
        record.skipped = True
        st.session_state.feedback_message = "Feedback skipped."
        st.rerun()
    if not save:
        return
    left = datetime.combine(leave_day, leave_time, CAMPUS_TZ)
    reached = datetime.combine(arrive_day, arrive_time, CAMPUS_TZ)
    if first_full is None:
        st.error("Choose whether your first-choice lot was full.")
    elif reached.astimezone(UTC) < left.astimezone(UTC) or reached.astimezone(UTC) > now.astimezone(UTC):
        st.error("Enter a departure at or before arrival and an arrival time that has already passed.")
    else:
        actual = round((reached.astimezone(UTC) - left.astimezone(UTC)).total_seconds() / 60)
        record.feedback = {
            "departure_at": left.isoformat(),
            "arrival_at": reached.isoformat(),
            "lot_used": parked,
            "first_lot_full": first_full == "Yes",
            "actual_travel_minutes": actual,
        }
        st.session_state.feedback_message = "Feedback saved for this session."
        st.rerun()


def feedback_data(record):
    return {
        "trip_id": record.id,
        "sample_trip": record.sample,
        "building": record.trip.building,
        "class_at": record.class_at.isoformat(),
        "permit": record.trip.permit,
        "recommended_departure_at": (record.class_at - timedelta(minutes=record.plan.total)).isoformat(),
        "planned_lot": record.plan.lot.name,
        "predicted_travel_minutes": record.plan.travel,
        "arrival_buffer_minutes": record.plan.buffer,
        "feedback": record.feedback,
    }


def feedback_panel():
    st.subheader("Post-trip feedback")
    st.caption("Feedback opens after class starts. Trip records last for this session. Download your feedback to keep a copy.")
    message = st.session_state.get("feedback_message")
    if message:
        st.success(message)
    now = campus_time()
    records = st.session_state.records
    due = [record for record in records if record.class_at <= now and not record.feedback and not record.skipped]
    if not any(record.sample for record in due) and st.button("Try a sample trip"):
        st.session_state.pop("feedback_message", None)
        records.insert(0, sample_trip(now))
        st.rerun()

    if due:
        by_id = {record.id: record for record in due}
        chosen_id = st.selectbox(
            "Trip to review", tuple(by_id),
            format_func=lambda record_id: (
                f"{'Sample · ' if by_id[record_id].sample else ''}"
                f"{by_id[record_id].trip.building} · {date_label(by_id[record_id].class_at)}"
            ),
        )
        feedback_form(by_id[chosen_id], now)

    st.subheader("Your trips")
    if not records:
        st.write("Started trips and saved feedback will appear here.")
    for record in records:
        name = f"{'Sample · ' if record.sample else ''}{record.trip.building}"
        if record.feedback:
            actual = record.feedback["actual_travel_minutes"]
            status = f"Feedback saved · {actual} min actual / {record.plan.travel} min estimated"
        elif record.skipped:
            status = "Feedback skipped"
        elif record.class_at <= now:
            status = "Feedback ready"
        else:
            status = "Feedback opens after class starts"
        st.write(f"**{name}** · {date_label(record.class_at)}")
        st.caption(status)

    exported = [feedback_data(record) for record in records if record.feedback]
    if exported:
        st.download_button(
            "Download feedback JSON", data=json.dumps(exported, indent=2),
            file_name="aggieroute-feedback.json", mime="application/json", on_click="ignore",
        )


st.set_page_config(page_title="AggieRoute", page_icon="🚗", layout="wide")
if "trip" not in st.session_state:
    st.session_state.trip = Trip()
    st.session_state.records = []
    st.session_state.selected_lot = recommend(st.session_state.trip)[0].lot.name

st.title("AggieRoute")
st.write("Find out when to leave for class, where to park, and how long the walk will take.")
st.info("Demo data. Drive times, parking rules, and walking paths are sample estimates.", icon="ℹ️")
planner_tab, feedback_tab = st.tabs(("Planner", "Feedback"))
with planner_tab:
    inputs, results = st.columns((1, 2), gap="large")
    with inputs:
        trip_form()
    with results:
        trip_result(st.session_state.trip)
with feedback_tab:
    feedback_panel()
