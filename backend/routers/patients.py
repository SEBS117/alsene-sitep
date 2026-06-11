"""Endpoints de pacientes: listado, detalle, creación, riesgo y resumen."""
import logging
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models
import schemas
from auth import get_current_user, require_staff
from database import get_db
from risk_engine import calculate_risk, risk_trend

logger = logging.getLogger("uvicorn.error")

router = APIRouter(prefix="/api/patients", tags=["patients"])


def _get_patient_or_404(db: Session, patient_id: int) -> models.Patient:
    patient = (
        db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    )
    if not patient:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")
    return patient


def _to_list_item(p: models.Patient) -> schemas.PatientListItem:
    item = schemas.PatientListItem.model_validate(p)
    if p.vitals:
        item.last_vital = schemas.VitalSignOut.model_validate(p.vitals[-1])
    return item


@router.get("", response_model=list[schemas.PatientListItem])
def list_patients(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    patients = (
        db.query(models.Patient)
        .filter(models.Patient.is_active == True)  # noqa: E712
        .order_by(models.Patient.risk_score.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return [_to_list_item(p) for p in patients]


@router.get("/by-folio/{folio}", response_model=schemas.PatientOut)
def get_patient_by_folio(
    folio: str,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    patient = (
        db.query(models.Patient)
        .filter(models.Patient.folio == folio.strip().upper())
        .first()
    )
    if not patient:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")
    return patient


@router.get("/{patient_id}", response_model=schemas.PatientOut)
def get_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    return _get_patient_or_404(db, patient_id)


def _folio_exists(db: Session, folio: str) -> bool:
    return (
        db.query(models.Patient).filter(models.Patient.folio == folio).first()
        is not None
    )


@router.post("", response_model=schemas.PatientOut, status_code=201)
def create_patient(
    payload: schemas.PatientCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(require_staff),
):
    patient_data = payload.model_dump()
    logger.info(f"Creando paciente: {patient_data}")

    # Normalizar el folio igual que en las búsquedas (by-folio, login)
    folio = (payload.folio or "").strip().upper() or None
    if folio is None:
        # Autogenerar el siguiente folio libre (el contador puede chocar
        # con folios existentes, p. ej. los del seed)
        year = datetime.now().year
        seq = db.query(models.Patient).count() + 1000
        folio = f"SITEP-{year}-{seq:04d}"
        while _folio_exists(db, folio):
            seq += 1
            folio = f"SITEP-{year}-{seq:04d}"
    elif _folio_exists(db, folio):
        logger.info(f"Folio duplicado rechazado: {folio}")
        raise HTTPException(status_code=422, detail="Este folio ya existe")

    patient = models.Patient(**payload.model_dump(exclude={"folio"}), folio=folio)
    db.add(patient)
    try:
        db.commit()
    except IntegrityError:
        # Respaldo del índice UNIQUE: nunca responder 500 por duplicado
        db.rollback()
        logger.warning(f"IntegrityError al crear paciente con folio {folio}")
        raise HTTPException(status_code=422, detail="Este folio ya existe")
    db.refresh(patient)
    logger.info(f"Paciente creado: id={patient.id} folio={patient.folio}")
    return patient


@router.put("/{patient_id}", response_model=schemas.PatientOut)
def update_patient(
    patient_id: int,
    payload: schemas.PatientUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(require_staff),
):
    patient = _get_patient_or_404(db, patient_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(patient, field, value)
    # Recalcular riesgo por si cambiaron comorbilidades
    score, level = calculate_risk(patient, patient.vitals)
    patient.risk_score = score
    patient.risk_level = level
    db.commit()
    db.refresh(patient)
    return patient


@router.get("/{patient_id}/risk", response_model=schemas.RiskOut)
def get_patient_risk(
    patient_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    patient = _get_patient_or_404(db, patient_id)
    vitals = patient.vitals
    score, level = calculate_risk(patient, vitals)
    return schemas.RiskOut(
        score=score,
        level=level,
        trend=risk_trend(vitals, patient),
        last_updated=vitals[-1].recorded_at if vitals else None,
    )


@router.get("/{patient_id}/summary")
def get_patient_summary(
    patient_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    patient = _get_patient_or_404(db, patient_id)
    vitals = patient.vitals
    appointments = (
        db.query(models.Appointment)
        .filter(models.Appointment.patient_id == patient.id)
        .order_by(models.Appointment.scheduled_date.desc())
        .limit(5)
        .all()
    )
    comorbidities = [
        name
        for flag, name in [
            (patient.diabetes, "Diabetes"),
            (patient.hypertension, "Hipertensión"),
            (patient.smoking, "Tabaquismo"),
            (patient.heart_disease, "Cardiopatía"),
            (patient.ckd, "Enf. Renal Crónica"),
        ]
        if flag
    ]
    return {
        "patient": schemas.PatientOut.model_validate(patient),
        "risk": {
            "score": patient.risk_score,
            "level": patient.risk_level,
            "trend": risk_trend(vitals, patient),
        },
        "comorbidities": comorbidities,
        "recent_vitals": [
            schemas.VitalSignOut.model_validate(v) for v in vitals[-4:]
        ][::-1],
        "vitals_7days": [schemas.VitalSignOut.model_validate(v) for v in vitals[-7:]],
        "recent_appointments": [
            schemas.AppointmentOut.model_validate(a) for a in appointments
        ],
    }
