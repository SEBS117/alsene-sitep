"""Endpoints de citas (ALSENE) con filtros, citas de hoy y urgentes."""
from datetime import date, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

import models
import schemas
from auth import get_current_user, require_staff
from database import get_db

router = APIRouter(prefix="/api/appointments", tags=["appointments"])


def _enrich(appt: models.Appointment) -> schemas.AppointmentOut:
    out = schemas.AppointmentOut.model_validate(appt)
    if appt.patient:
        out.patient_name = appt.patient.full_name
        out.patient_folio = appt.patient.folio
    if appt.doctor:
        out.doctor_name = appt.doctor.full_name
    return out


def _base_query(db: Session):
    return db.query(models.Appointment).options(
        joinedload(models.Appointment.patient),
        joinedload(models.Appointment.doctor),
    )


@router.get("", response_model=list[schemas.AppointmentOut])
def list_appointments(
    date_filter: Optional[date] = None,
    doctor_id: Optional[int] = None,
    patient_id: Optional[int] = None,
    status: Optional[str] = None,
    source: Optional[str] = None,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    q = _base_query(db)
    if date_filter:
        start = datetime.combine(date_filter, datetime.min.time())
        q = q.filter(
            models.Appointment.scheduled_date >= start,
            models.Appointment.scheduled_date < start + timedelta(days=1),
        )
    if doctor_id:
        q = q.filter(models.Appointment.doctor_id == doctor_id)
    if patient_id:
        q = q.filter(models.Appointment.patient_id == patient_id)
    if status:
        q = q.filter(models.Appointment.status == status.upper())
    if source:
        q = q.filter(models.Appointment.source == source.upper())

    # Un PATIENT solo ve sus propias citas
    if user.role == "PATIENT":
        patient = (
            db.query(models.Patient)
            .filter(models.Patient.folio == user.folio)
            .first()
        )
        if not patient:
            return []
        q = q.filter(models.Appointment.patient_id == patient.id)

    appts = q.order_by(models.Appointment.scheduled_date).all()
    return [_enrich(a) for a in appts]


@router.get("/today", response_model=list[schemas.AppointmentOut])
def today_appointments(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    start = datetime.combine(date.today(), datetime.min.time())
    appts = (
        _base_query(db)
        .filter(
            models.Appointment.scheduled_date >= start,
            models.Appointment.scheduled_date < start + timedelta(days=1),
        )
        .order_by(models.Appointment.scheduled_date)
        .all()
    )
    return [_enrich(a) for a in appts]


@router.get("/urgent", response_model=list[schemas.AppointmentOut])
def urgent_appointments(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    appts = (
        _base_query(db)
        .filter(
            models.Appointment.priority == "URGENT",
            models.Appointment.status.notin_(["CANCELLED", "COMPLETED"]),
        )
        .order_by(models.Appointment.scheduled_date)
        .all()
    )
    return [_enrich(a) for a in appts]


@router.post("", response_model=schemas.AppointmentOut, status_code=201)
def create_appointment(
    payload: schemas.AppointmentCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    patient = (
        db.query(models.Patient)
        .filter(models.Patient.id == payload.patient_id)
        .first()
    )
    if not patient:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")
    doctor = (
        db.query(models.Doctor).filter(models.Doctor.id == payload.doctor_id).first()
    )
    if not doctor:
        raise HTTPException(status_code=404, detail="Médico no encontrado")

    appt = models.Appointment(**payload.model_dump())
    if not appt.specialty:
        appt.specialty = doctor.specialty
    db.add(appt)
    db.commit()
    db.refresh(appt)
    return _enrich(appt)


@router.put("/{appointment_id}", response_model=schemas.AppointmentOut)
def update_appointment(
    appointment_id: int,
    payload: schemas.AppointmentUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    appt = _base_query(db).filter(models.Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Cita no encontrada")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(appt, field, value)
    db.commit()
    db.refresh(appt)
    return _enrich(appt)


@router.delete("/{appointment_id}", response_model=schemas.AppointmentOut)
def cancel_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    appt = _base_query(db).filter(models.Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Cita no encontrada")
    appt.status = "CANCELLED"
    db.commit()
    db.refresh(appt)
    return _enrich(appt)
