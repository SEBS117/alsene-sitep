"""Chatbot ALSENE basado en reglas (sin LLM externo).

Mantiene el estado de cada conversación en memoria, por session_id.
"""
import json
import unicodedata
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import models
import schemas
from auth import get_current_user_optional
from database import get_db

router = APIRouter(prefix="/api/chatbot", tags=["chatbot"])

# Estado de sesiones de chat: {session_id: {...}}
SESSIONS: dict[str, dict] = {}

SPECIALTIES = [
    "Medicina General",
    "Cardiología",
    "Pediatría",
    "Psicología",
    "Ginecología",
    "Urgencias",
]

DEFAULT_OPTIONS = ["Agendar cita", "Ver mis citas", "Mis resultados", "Hablar con médico"]

AFFIRMATIVE = ["si", "sí", "claro", "ok", "vale", "confirmo", "confirmar", "me funciona", "de acuerdo", "perfecto"]
NEGATIVE = ["no", "otro", "cambiar", "no puedo"]


def _normalize(text: str) -> str:
    text = text.lower().strip()
    return "".join(
        c for c in unicodedata.normalize("NFD", text) if unicodedata.category(c) != "Mn"
    )


def _get_patient(db: Session, folio: str | None) -> models.Patient | None:
    if not folio:
        return None
    return (
        db.query(models.Patient)
        .filter(models.Patient.folio == folio.strip().upper())
        .first()
    )


def _find_doctor(db: Session, specialty: str) -> models.Doctor | None:
    key = _normalize(specialty).split()[0]
    doctors = (
        db.query(models.Doctor)
        .filter(models.Doctor.is_active == True)  # noqa: E712
        .all()
    )
    for d in doctors:
        if key in _normalize(d.specialty):
            return d
    return None


def _next_slot(db: Session, doctor: models.Doctor) -> datetime:
    """Primer horario libre del médico a partir de mañana a las 09:00."""
    try:
        schedule = json.loads(doctor.schedule) if doctor.schedule else {}
    except (ValueError, TypeError):
        schedule = {}
    weekdays = schedule.get("weekdays", [0, 1, 2, 3, 4])
    start_h = int(schedule.get("start", "09:00").split(":")[0])
    end_h = int(schedule.get("end", "17:00").split(":")[0])

    cursor = (datetime.now() + timedelta(days=1)).replace(
        hour=start_h, minute=0, second=0, microsecond=0
    )
    for _ in range(14 * (end_h - start_h) * 2):
        if cursor.weekday() in weekdays and start_h <= cursor.hour < end_h:
            exists = (
                db.query(models.Appointment)
                .filter(
                    models.Appointment.doctor_id == doctor.id,
                    models.Appointment.scheduled_date == cursor,
                    models.Appointment.status != "CANCELLED",
                )
                .first()
            )
            if not exists:
                return cursor
        cursor += timedelta(minutes=30)
        if cursor.hour >= end_h:
            cursor = (cursor + timedelta(days=1)).replace(hour=start_h, minute=0)
    return (datetime.now() + timedelta(days=1)).replace(hour=10, minute=0, second=0, microsecond=0)


def _fmt(dt: datetime) -> str:
    days = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]
    return f"{days[dt.weekday()]} {dt.day:02d}/{dt.month:02d} a las {dt.strftime('%H:%M')}"


@router.post("", response_model=schemas.ChatResponse)
def chat(
    payload: schemas.ChatRequest,
    db: Session = Depends(get_db),
    user: models.User | None = Depends(get_current_user_optional),
):
    # El chatbot es público: los visitantes pueden agendar sin iniciar sesión.
    msg = _normalize(payload.message)
    session = SESSIONS.setdefault(payload.session_id, {"state": "start"})
    folio = payload.patient_folio or (
        user.folio if user and user.role == "PATIENT" else None
    )
    patient = _get_patient(db, folio)
    name = (
        patient.full_name.split()[0]
        if patient
        else (user.full_name.split()[0] if user else "")
    )

    # --- Confirmación de cita pendiente ---
    if session.get("state") == "awaiting_confirm":
        if any(word in msg for word in AFFIRMATIVE):
            doctor = db.get(models.Doctor, session["doctor_id"])
            appt = models.Appointment(
                patient_id=session["patient_id"],
                doctor_id=doctor.id,
                scheduled_date=datetime.fromisoformat(session["slot"]),
                duration_min=30,
                specialty=doctor.specialty,
                reason="Cita agendada vía chatbot ALSENE",
                status="CONFIRMED",
                source="ALSENE",
                priority="NORMAL",
                amount=450.0,
                payment_status="PENDING",
            )
            db.add(appt)
            db.commit()
            db.refresh(appt)
            out = schemas.AppointmentOut.model_validate(appt)
            out.doctor_name = doctor.full_name
            SESSIONS[payload.session_id] = {"state": "start"}
            return schemas.ChatResponse(
                reply="✅ Cita confirmada. Te recordamos 24h antes por este chat.",
                action="APPOINTMENT_CREATED",
                appointment_data=out,
                options=DEFAULT_OPTIONS,
            )
        if any(word in msg for word in NEGATIVE):
            SESSIONS[payload.session_id] = {"state": "awaiting_specialty"}
            return schemas.ChatResponse(
                reply="De acuerdo. ¿Quieres elegir otra especialidad u otro horario?",
                options=SPECIALTIES,
            )

    # --- Cancelación ---
    if "cancelar" in msg:
        if not patient:
            return schemas.ChatResponse(
                reply="Para cancelar una cita necesito tu folio de paciente. Inicia sesión con tu folio SITEP.",
                options=DEFAULT_OPTIONS,
            )
        active = (
            db.query(models.Appointment)
            .filter(
                models.Appointment.patient_id == patient.id,
                models.Appointment.status.in_(["PENDING", "CONFIRMED"]),
            )
            .order_by(models.Appointment.scheduled_date)
            .all()
        )
        if not active:
            return schemas.ChatResponse(
                reply="No tienes citas activas para cancelar.",
                options=DEFAULT_OPTIONS,
            )
        listado = "\n".join(
            f"• #{a.id} — {a.specialty} el {_fmt(a.scheduled_date)}" for a in active
        )
        session.update({"state": "awaiting_cancel", "patient_id": patient.id})
        return schemas.ChatResponse(
            reply=f"Estas son tus citas activas:\n{listado}\n\nEscribe el número de la cita que quieres cancelar.",
        )

    if session.get("state") == "awaiting_cancel":
        digits = "".join(c for c in msg if c.isdigit())
        if digits:
            appt = (
                db.query(models.Appointment)
                .filter(
                    models.Appointment.id == int(digits),
                    models.Appointment.patient_id == session.get("patient_id"),
                )
                .first()
            )
            if appt:
                appt.status = "CANCELLED"
                db.commit()
                SESSIONS[payload.session_id] = {"state": "start"}
                return schemas.ChatResponse(
                    reply=f"Tu cita #{appt.id} fue cancelada. ¿Quieres elegir otro horario?",
                    options=DEFAULT_OPTIONS,
                )
        return schemas.ChatResponse(
            reply="No encontré esa cita. Escribe solo el número, por ejemplo: 12",
        )

    # --- Ver citas ---
    if "mis citas" in msg or ("ver" in msg and "cita" in msg):
        if not patient:
            return schemas.ChatResponse(
                reply="Necesito tu folio de paciente para mostrar tus citas.",
                options=DEFAULT_OPTIONS,
            )
        appts = (
            db.query(models.Appointment)
            .filter(
                models.Appointment.patient_id == patient.id,
                models.Appointment.status.in_(["PENDING", "CONFIRMED"]),
            )
            .order_by(models.Appointment.scheduled_date)
            .all()
        )
        if not appts:
            return schemas.ChatResponse(
                reply=f"{name}, no tienes citas próximas. ¿Quieres agendar una?",
                options=["Agendar cita"],
            )
        listado = "\n".join(
            f"• {a.specialty} el {_fmt(a.scheduled_date)} ({a.status})" for a in appts
        )
        return schemas.ChatResponse(
            reply=f"Tus próximas citas:\n{listado}",
            options=DEFAULT_OPTIONS,
        )

    # --- Resultados ---
    if "resultado" in msg:
        if patient:
            return schemas.ChatResponse(
                reply=(
                    f"Tu índice de riesgo actual es P(R)={patient.risk_score} "
                    f"({patient.risk_level}). Puedes ver el detalle en tu portal."
                ),
                options=DEFAULT_OPTIONS,
            )
        return schemas.ChatResponse(
            reply="Inicia sesión con tu folio para consultar tus resultados.",
            options=DEFAULT_OPTIONS,
        )

    # --- Especialidad seleccionada ---
    for sp in SPECIALTIES:
        if _normalize(sp).split()[0] in msg:
            if not patient:
                return schemas.ChatResponse(
                    reply="Para agendar necesito tu folio de paciente.",
                    options=DEFAULT_OPTIONS,
                )
            doctor = _find_doctor(db, sp)
            if not doctor:
                return schemas.ChatResponse(
                    reply=f"Por ahora no hay médicos disponibles en {sp}. ¿Otra especialidad?",
                    options=SPECIALTIES,
                )
            slot = _next_slot(db, doctor)
            session.update({
                "state": "awaiting_confirm",
                "doctor_id": doctor.id,
                "patient_id": patient.id,
                "slot": slot.isoformat(),
            })
            return schemas.ChatResponse(
                reply=(
                    f"Tengo disponibilidad con {doctor.full_name} el {_fmt(slot)}. "
                    "¿Te funciona?"
                ),
                options=["Sí, confirmar", "No, otro horario"],
            )

    # --- Intención de agendar ---
    if any(word in msg for word in ["cita", "agendar", "reservar", "consulta"]):
        session["state"] = "awaiting_specialty"
        return schemas.ChatResponse(
            reply="¿Para qué especialidad necesitas la cita?",
            options=SPECIALTIES,
        )

    # --- Hablar con médico ---
    if "medico" in msg or "doctor" in msg or "hablar" in msg:
        return schemas.ChatResponse(
            reply=(
                "Un miembro del equipo de salud revisará tu mensaje. "
                "Si es una urgencia, llama al 911 o acude a urgencias."
            ),
            options=DEFAULT_OPTIONS,
        )

    # --- Default ---
    saludo = f"Hola {name}" if name else "Hola"
    return schemas.ChatResponse(
        reply=f"{saludo} 👋 ¿En qué te puedo ayudar?",
        options=DEFAULT_OPTIONS,
    )
