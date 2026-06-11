"""Modelos SQLAlchemy del sistema ALSENE × SITEP."""
from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
)
from sqlalchemy.orm import relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    email = Column(String, unique=True, nullable=False, index=True)
    full_name = Column(String, nullable=False)
    hashed_pw = Column(String, nullable=False)
    role = Column(String, nullable=False)  # "STAFF" o "PATIENT"
    folio = Column(String, nullable=True, unique=True)
    is_active = Column(Boolean, default=True)


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True)
    full_name = Column(String, nullable=False)
    specialty = Column(String, nullable=False)
    email = Column(String, unique=True)
    phone = Column(String)
    schedule = Column(String)  # JSON serializado
    is_active = Column(Boolean, default=True)

    appointments = relationship("Appointment", back_populates="doctor")


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True)
    folio = Column(String, unique=True, nullable=False, index=True)
    full_name = Column(String, nullable=False)
    age = Column(Integer)
    gender = Column(String)  # "M" o "F"
    email = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    diagnosis = Column(String)
    diabetes = Column(Boolean, default=False)
    hypertension = Column(Boolean, default=False)
    smoking = Column(Boolean, default=False)
    heart_disease = Column(Boolean, default=False)
    ckd = Column(Boolean, default=False)  # Enfermedad Renal Crónica
    baseline_ta_sys = Column(Integer)
    baseline_ta_dia = Column(Integer)
    baseline_glucose = Column(Integer)
    baseline_pulse = Column(Integer)
    discharge_date = Column(DateTime)
    risk_score = Column(Float, default=0.10)
    risk_level = Column(String, default="GREEN")  # GREEN | YELLOW | RED
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.now)

    vitals = relationship(
        "VitalSign",
        back_populates="patient",
        order_by="VitalSign.recorded_at",
        cascade="all, delete-orphan",
    )
    appointments = relationship("Appointment", back_populates="patient")


class VitalSign(Base):
    __tablename__ = "vital_signs"

    id = Column(Integer, primary_key=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    ta_systolic = Column(Integer)   # mmHg
    ta_diastolic = Column(Integer)  # mmHg
    glucose = Column(Integer)       # mg/dL
    pulse = Column(Integer)         # lpm
    temperature = Column(Float)     # Celsius
    notes = Column(String, nullable=True)
    recorded_at = Column(DateTime, default=datetime.now)
    recorded_by = Column(String, default="staff")  # "patient" o "staff"

    patient = relationship("Patient", back_populates="vitals")


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    scheduled_date = Column(DateTime, nullable=False)
    duration_min = Column(Integer, default=30)
    specialty = Column(String)
    reason = Column(String)
    status = Column(String, default="PENDING")  # PENDING|CONFIRMED|COMPLETED|CANCELLED
    source = Column(String, default="ALSENE")   # ALSENE | SITEP_AUTO
    priority = Column(String, default="NORMAL")  # NORMAL | URGENT
    amount = Column(Float, default=0.0)
    payment_status = Column(String, default="PENDING")  # PENDING | PAID
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.now)

    patient = relationship("Patient", back_populates="appointments")
    doctor = relationship("Doctor", back_populates="appointments")
