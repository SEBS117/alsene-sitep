"""Endpoints de signos vitales + integración automática SITEP → ALSENE.

Al registrar una lectura se recalcula P(R). Si el nivel pasa a RED (y antes
no lo era) se crea automáticamente una cita urgente en ALSENE.
"""
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from auth import get_current_user
from database import get_db
from risk_engine import calculate_risk

router = APIRouter(prefix="/api/patients", tags=["vitals"])


def get_primary_doctor(db: Session, patient: models.Patient) -> models.Doctor:
    """Asigna el médico para la cita urgente automática.

    Prioridad: cardiólogo si hay cardiopatía, después Urgencias y Triage,
    y como último recurso el primer médico activo.
    """
    if patient.heart_disease:
        doc = (
            db.query(models.Doctor)
            .filter(models.Doctor.specialty == "Cardiología", models.Doctor.is_active == True)  # noqa: E712
            .first()
        )
        if doc:
            return doc
    doc = (
        db.query(models.Doctor)
        .filter(
            models.Doctor.specialty.ilike("%urgencias%"),
            models.Doctor.is_active == True,  # noqa: E712
        )
        .first()
    )
    if doc:
        return doc
    return (
        db.query(models.Doctor)
        .filter(models.Doctor.is_active == True)  # noqa: E712
        .first()
    )


@router.get("/{patient_id}/vitals", response_model=list[schemas.VitalSignOut])
def list_vitals(
    patient_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    vitals = (
        db.query(models.VitalSign)
        .filter(models.VitalSign.patient_id == patient_id)
        .order_by(models.VitalSign.recorded_at.desc())
        .limit(30)
        .all()
    )
    return vitals[::-1]  # cronológico ascendente


@router.post("/{patient_id}/vitals")
def create_vital(
    patient_id: int,
    payload: schemas.VitalSignCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    patient = (
        db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    )
    if not patient:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")

    # Un PATIENT solo puede registrar sus propios signos vitales
    if user.role == "PATIENT" and user.folio != patient.folio:
        raise HTTPException(status_code=403, detail="No autorizado para este paciente")

    previous_level = patient.risk_level

    vital = models.VitalSign(
        patient_id=patient.id,
        recorded_at=datetime.now(),
        **payload.model_dump(),
    )
    if user.role == "PATIENT":
        vital.recorded_by = "patient"
    db.add(vital)
    db.flush()
    db.refresh(patient)

    new_score, new_level = calculate_risk(patient, patient.vitals)
    patient.risk_score = new_score
    patient.risk_level = new_level

    response = {
        "vital": schemas.VitalSignOut.model_validate(vital).model_dump(mode="json"),
        "risk": {"score": new_score, "level": new_level},
    }

    # --- Integración SITEP → ALSENE: cita urgente automática ---
    if new_level == "RED" and previous_level != "RED":
        doctor = get_primary_doctor(db, patient)
        tomorrow = datetime.now() + timedelta(days=1)
        specialty = (patient.diagnosis or "Medicina General").split("+")[0].strip()
        appointment = models.Appointment(
            patient_id=patient.id,
            doctor_id=doctor.id,
            scheduled_date=tomorrow.replace(hour=10, minute=0, second=0, microsecond=0),
            duration_min=30,
            specialty=specialty,
            reason=f"SITEP: P(R)={new_score} — Intervención preventiva urgente",
            status="PENDING",
            source="SITEP_AUTO",
            priority="URGENT",
            amount=0.0,
            payment_status="PENDING",
        )
        db.add(appointment)
        db.flush()
        appt_out = schemas.AppointmentOut.model_validate(appointment)
        appt_out.doctor_name = doctor.full_name
        appt_out.patient_name = patient.full_name
        appt_out.patient_folio = patient.folio
        response["alert"] = {
            "type": "URGENT_APPOINTMENT_CREATED",
            "appointment_id": appointment.id,
            "appointment": appt_out.model_dump(mode="json"),
            "message": "⚠️ Cita urgente creada automáticamente por el sistema SITEP",
        }

    db.commit()
    return response
