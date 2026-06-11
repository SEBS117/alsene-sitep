"""Esquemas Pydantic (request/response) del API."""
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


# ---------- Auth ----------

class LoginRequest(BaseModel):
    email: str
    password: str


class LoginFolioRequest(BaseModel):
    folio: str
    pin: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    role: str
    folio: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Doctors ----------

class DoctorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    specialty: str
    email: Optional[str] = None
    phone: Optional[str] = None
    schedule: Optional[str] = None
    is_active: bool


# ---------- Vital Signs ----------

class VitalSignCreate(BaseModel):
    ta_systolic: int
    ta_diastolic: int
    glucose: int
    pulse: int
    temperature: float = 36.5
    notes: Optional[str] = None
    recorded_by: str = "staff"


class VitalSignOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    ta_systolic: int
    ta_diastolic: int
    glucose: int
    pulse: int
    temperature: Optional[float] = None
    notes: Optional[str] = None
    recorded_at: datetime
    recorded_by: str


# ---------- Patients ----------

class PatientBase(BaseModel):
    full_name: str
    age: Optional[int] = None
    gender: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    diagnosis: Optional[str] = None
    diabetes: bool = False
    hypertension: bool = False
    smoking: bool = False
    heart_disease: bool = False
    ckd: bool = False
    baseline_ta_sys: Optional[int] = None
    baseline_ta_dia: Optional[int] = None
    baseline_glucose: Optional[int] = None
    baseline_pulse: Optional[int] = None
    discharge_date: Optional[datetime] = None


class PatientCreate(PatientBase):
    folio: Optional[str] = None  # se autogenera si no se envía
    user_id: Optional[int] = None  # se vincula después, al crear el acceso


class PatientUpdate(BaseModel):
    full_name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    diagnosis: Optional[str] = None
    diabetes: Optional[bool] = None
    hypertension: Optional[bool] = None
    smoking: Optional[bool] = None
    heart_disease: Optional[bool] = None
    ckd: Optional[bool] = None
    is_active: Optional[bool] = None


class PatientOut(PatientBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    folio: str
    risk_score: float
    risk_level: str
    is_active: bool
    created_at: Optional[datetime] = None


class PatientListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    folio: str
    full_name: str
    age: Optional[int] = None
    diagnosis: Optional[str] = None
    risk_score: float
    risk_level: str
    last_vital: Optional[VitalSignOut] = None


class RiskOut(BaseModel):
    score: float
    level: str
    trend: str  # "up" | "down" | "stable"
    last_updated: Optional[datetime] = None


# ---------- Appointments ----------

class AppointmentCreate(BaseModel):
    patient_id: int
    doctor_id: int
    scheduled_date: datetime
    duration_min: int = 30
    specialty: Optional[str] = None
    reason: Optional[str] = None
    status: str = "PENDING"
    source: str = "ALSENE"
    priority: str = "NORMAL"
    amount: float = 0.0
    payment_status: str = "PENDING"
    notes: Optional[str] = None


class AppointmentUpdate(BaseModel):
    scheduled_date: Optional[datetime] = None
    doctor_id: Optional[int] = None
    duration_min: Optional[int] = None
    specialty: Optional[str] = None
    reason: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    amount: Optional[float] = None
    payment_status: Optional[str] = None
    notes: Optional[str] = None


class AppointmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    doctor_id: int
    scheduled_date: datetime
    duration_min: int
    specialty: Optional[str] = None
    reason: Optional[str] = None
    status: str
    source: str
    priority: str
    amount: float
    payment_status: str
    notes: Optional[str] = None
    created_at: Optional[datetime] = None
    patient_name: Optional[str] = None
    patient_folio: Optional[str] = None
    doctor_name: Optional[str] = None


# ---------- Chatbot ----------

class ChatRequest(BaseModel):
    message: str
    session_id: str
    patient_folio: Optional[str] = None


class ChatResponse(BaseModel):
    reply: str
    action: Optional[str] = None
    options: Optional[list[str]] = None
    appointment_data: Optional[AppointmentOut] = None


# ---------- Stats ----------

class StatsOverview(BaseModel):
    total_patients: int
    red_count: int
    yellow_count: int
    green_count: int
    today_appointments: int
    completed_today: int
    revenue_today: float
