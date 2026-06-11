"""Endpoints de médicos: listado, horarios y disponibilidad por fecha."""
import json
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="/api/doctors", tags=["doctors"])


def _get_doctor_or_404(db: Session, doctor_id: int) -> models.Doctor:
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Médico no encontrado")
    return doctor


def _parse_schedule(doctor: models.Doctor) -> dict:
    default = {"weekdays": [0, 1, 2, 3, 4], "start": "09:00", "end": "17:00", "slot_min": 30}
    if not doctor.schedule:
        return default
    try:
        parsed = json.loads(doctor.schedule)
        return {**default, **parsed}
    except (ValueError, TypeError):
        return default


@router.get("", response_model=list[schemas.DoctorOut])
def list_doctors(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    return (
        db.query(models.Doctor)
        .filter(models.Doctor.is_active == True)  # noqa: E712
        .order_by(models.Doctor.full_name)
        .all()
    )


@router.get("/{doctor_id}/schedule")
def doctor_schedule(
    doctor_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    doctor = _get_doctor_or_404(db, doctor_id)
    return {
        "doctor_id": doctor.id,
        "full_name": doctor.full_name,
        "specialty": doctor.specialty,
        "schedule": _parse_schedule(doctor),
    }


@router.get("/{doctor_id}/availability")
def doctor_availability(
    doctor_id: int,
    date: date,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    doctor = _get_doctor_or_404(db, doctor_id)
    schedule = _parse_schedule(doctor)

    if date.weekday() not in schedule["weekdays"]:
        return {"doctor_id": doctor.id, "date": str(date), "slots": []}

    start_h, start_m = map(int, schedule["start"].split(":"))
    end_h, end_m = map(int, schedule["end"].split(":"))
    slot_min = int(schedule.get("slot_min", 30))

    day_start = datetime.combine(date, datetime.min.time())
    cursor = day_start.replace(hour=start_h, minute=start_m)
    day_end = day_start.replace(hour=end_h, minute=end_m)

    booked = (
        db.query(models.Appointment)
        .filter(
            models.Appointment.doctor_id == doctor.id,
            models.Appointment.scheduled_date >= day_start,
            models.Appointment.scheduled_date < day_start + timedelta(days=1),
            models.Appointment.status != "CANCELLED",
        )
        .all()
    )
    booked_times = {a.scheduled_date.strftime("%H:%M") for a in booked}

    slots = []
    now = datetime.now()
    while cursor < day_end:
        hhmm = cursor.strftime("%H:%M")
        if hhmm not in booked_times and cursor > now:
            slots.append(hhmm)
        cursor += timedelta(minutes=slot_min)

    return {"doctor_id": doctor.id, "date": str(date), "slots": slots}
