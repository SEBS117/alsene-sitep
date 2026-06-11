"""Datos de prueba (seed) del sistema ALSENE × SITEP.

Ejecutable de forma independiente:  python seed.py
main.py también lo invoca en el startup si la base de datos está vacía.
"""
import json
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

import models
from auth import hash_password
from database import Base, SessionLocal, engine
from risk_engine import calculate_risk

STAFF_USERS = [
    {"email": "admin@umb.mx", "password": "admin123", "full_name": "Admin Sistema"},
    {"email": "medina@umb.mx", "password": "medina123", "full_name": "Dra. Elizabeth Medina"},
    {"email": "mendoza@umb.mx", "password": "mendoza123", "full_name": "Dr. Carlos Mendoza"},
]

DEFAULT_SCHEDULE = json.dumps(
    {"weekdays": [0, 1, 2, 3, 4], "start": "09:00", "end": "17:00", "slot_min": 30}
)

DOCTORS = [
    {"full_name": "Dra. Elizabeth Medina Morales", "specialty": "Urgencias y Triage", "email": "medina@umb.mx", "phone": "55-1000-0001"},
    {"full_name": "Dr. Carlos Mendoza", "specialty": "Cardiología", "email": "mendoza@umb.mx", "phone": "55-1000-0002"},
    {"full_name": "Dra. Beatriz Gómez", "specialty": "Pediatría", "email": "gomez@umb.mx", "phone": "55-1000-0003"},
    {"full_name": "Dr. Alejandro Ruiz", "specialty": "Medicina General", "email": "ruiz@umb.mx", "phone": "55-1000-0004"},
    {"full_name": "Dra. Diana Salgado", "specialty": "Psicología Clínica", "email": "salgado@umb.mx", "phone": "55-1000-0005"},
    {"full_name": "Dra. Fernanda López", "specialty": "Ginecología", "email": "lopez@umb.mx", "phone": "55-1000-0006"},
]

# PIN de acceso de todos los pacientes demo: 1234
PATIENTS = [
    {
        "folio": "SITEP-2026-0847",
        "full_name": "Roberto González Herrera",
        "age": 68, "gender": "M",
        "diagnosis": "Hipertensión Arterial + Diabetes Mellitus T2",
        "diabetes": True, "hypertension": True, "smoking": True,
        "vitals": [
            (144, 88, 186, 82), (148, 90, 192, 84), (150, 91, 198, 86),
            (152, 93, 206, 88), (154, 94, 210, 90), (156, 95, 214, 92),
            (158, 97, 218, 94),
        ],
    },
    {
        "folio": "SITEP-2026-0848",
        "full_name": "Sofía Martínez Ríos",
        "age": 54, "gender": "F",
        "diagnosis": "Insuficiencia Cardíaca Congestiva Clase II",
        "heart_disease": True, "hypertension": True,
        "vitals": [
            (142, 86, 110, 88), (146, 88, 112, 90), (150, 90, 114, 92),
            (154, 92, 116, 94), (156, 93, 118, 96), (158, 94, 120, 98),
            (160, 96, 122, 100),
        ],
    },
    {
        "folio": "SITEP-2026-0849",
        "full_name": "Carmen Reyes Martínez",
        "age": 71, "gender": "F",
        "diagnosis": "Enfermedad Renal Crónica + Hipertensión",
        "ckd": True, "hypertension": True, "diabetes": True,
        "vitals": [
            (148, 90, 160, 76), (151, 92, 165, 77), (153, 93, 168, 78),
            (155, 94, 170, 79), (156, 95, 172, 80), (157, 96, 174, 80),
            (158, 97, 176, 81),
        ],
    },
    {
        "folio": "SITEP-2026-0850",
        "full_name": "Luis Hernández Vargas",
        "age": 62, "gender": "M",
        "diagnosis": "Diabetes Mellitus T2 + Neuropatía Periférica",
        "diabetes": True, "smoking": True,
        "vitals": [
            (132, 82, 195, 74), (133, 82, 198, 74), (134, 83, 200, 75),
            (134, 83, 202, 75), (135, 84, 205, 76), (136, 84, 208, 76),
            (136, 85, 210, 77),
        ],
    },
    {
        "folio": "SITEP-2026-0851",
        "full_name": "María Gutiérrez Soto",
        "age": 49, "gender": "F",
        "diagnosis": "Hipertensión Esencial",
        "hypertension": True,
        "vitals": [
            (128, 80, 92, 70), (130, 81, 93, 70), (131, 82, 93, 71),
            (132, 82, 94, 71), (132, 83, 94, 72), (133, 83, 95, 72),
            (134, 84, 95, 72),
        ],
    },
    {
        "folio": "SITEP-2026-0852",
        "full_name": "Jorge Ramírez Castro",
        "age": 57, "gender": "M",
        "diagnosis": "Diabetes Mellitus T2",
        "diabetes": True,
        "vitals": [
            (118, 76, 126, 68), (119, 76, 128, 68), (120, 77, 130, 68),
            (120, 77, 129, 69), (121, 78, 128, 69), (121, 78, 127, 69),
            (120, 77, 126, 68),
        ],
    },
    {
        "folio": "SITEP-2026-0853",
        "full_name": "Ana Flores Benítez",
        "age": 45, "gender": "F",
        "diagnosis": "Hipertensión Arterial Leve",
        "hypertension": True,
        "vitals": [
            (115, 74, 88, 66), (116, 74, 89, 66), (116, 75, 88, 67),
            (117, 75, 89, 67), (117, 74, 88, 66), (116, 74, 88, 66),
            (116, 75, 87, 66),
        ],
    },
    # Paciente DEMO: P(R) = 0.69, justo debajo del umbral RED (0.70).
    # Una sola lectura alta (p. ej. TA 182 / glucosa 260) lo cruza a RED
    # y dispara la cita urgente automática SITEP → ALSENE en vivo.
    {
        "folio": "SITEP-2026-0854",
        "full_name": "Héctor Salinas Ortega",
        "age": 66, "gender": "M",
        "diagnosis": "Cardiopatía Isquémica + Diabetes Mellitus T2",
        "diabetes": True, "hypertension": True, "smoking": True, "heart_disease": True,
        "vitals": [
            (160, 95, 250, 100), (161, 95, 251, 100), (162, 96, 252, 101),
            (162, 96, 252, 101), (163, 96, 252, 102), (164, 97, 253, 102),
            (165, 97, 254, 102),
        ],
    },
]


def seed_database() -> bool:
    """Crea los datos de prueba si la base de datos está vacía.

    Retorna True si se sembraron datos, False si ya existían.
    """
    Base.metadata.create_all(bind=engine)
    db: Session = SessionLocal()
    try:
        if db.query(models.User).count() > 0:
            return False

        # --- Usuarios STAFF ---
        for u in STAFF_USERS:
            db.add(models.User(
                email=u["email"],
                full_name=u["full_name"],
                hashed_pw=hash_password(u["password"]),
                role="STAFF",
            ))

        # --- Médicos ---
        doctors = []
        for d in DOCTORS:
            doc = models.Doctor(schedule=DEFAULT_SCHEDULE, is_active=True, **d)
            db.add(doc)
            doctors.append(doc)
        db.flush()

        # --- Pacientes, usuarios PATIENT y signos vitales ---
        now = datetime.now()
        patients = []
        for p in PATIENTS:
            vitals_data = p.pop("vitals")
            first = vitals_data[0]
            patient_user = models.User(
                email=f"{p['folio'].lower()}@pacientes.sitep.mx",
                full_name=p["full_name"],
                hashed_pw=hash_password("1234"),
                role="PATIENT",
                folio=p["folio"],
            )
            db.add(patient_user)
            db.flush()

            patient = models.Patient(
                **p,
                baseline_ta_sys=first[0],
                baseline_ta_dia=first[1],
                baseline_glucose=first[2],
                baseline_pulse=first[3],
                discharge_date=now - timedelta(days=8),
                user_id=patient_user.id,
            )
            db.add(patient)
            db.flush()

            for i, (ta_s, ta_d, gl, pu) in enumerate(vitals_data):
                db.add(models.VitalSign(
                    patient_id=patient.id,
                    ta_systolic=ta_s,
                    ta_diastolic=ta_d,
                    glucose=gl,
                    pulse=pu,
                    temperature=round(36.4 + (i % 3) * 0.2, 1),
                    recorded_at=(now - timedelta(days=6 - i)).replace(
                        hour=8, minute=0, second=0, microsecond=0
                    ),
                    recorded_by="patient",
                ))
            db.flush()

            db.refresh(patient)
            score, level = calculate_risk(patient, patient.vitals)
            patient.risk_score = score
            patient.risk_level = level
            patients.append(patient)

        # --- Citas de hoy: 8 en total, 3 SITEP_AUTO urgentes ---
        today = now.replace(minute=0, second=0, microsecond=0)
        appointments = [
            # 3 citas automáticas SITEP (urgentes)
            dict(patient=patients[0], doctor=doctors[0], hour=9, status="PENDING",
                 source="SITEP_AUTO", priority="URGENT", amount=0.0, pay="PENDING",
                 reason=f"SITEP: P(R)={patients[0].risk_score} — Intervención preventiva urgente"),
            dict(patient=patients[1], doctor=doctors[1], hour=10, status="CONFIRMED",
                 source="SITEP_AUTO", priority="URGENT", amount=0.0, pay="PENDING",
                 reason=f"SITEP: P(R)={patients[1].risk_score} — Intervención preventiva urgente"),
            dict(patient=patients[2], doctor=doctors[0], hour=11, status="PENDING",
                 source="SITEP_AUTO", priority="URGENT", amount=0.0, pay="PENDING",
                 reason=f"SITEP: P(R)={patients[2].risk_score} — Intervención preventiva urgente"),
            # 5 citas ALSENE normales
            dict(patient=patients[3], doctor=doctors[3], hour=9, status="COMPLETED",
                 source="ALSENE", priority="NORMAL", amount=450.0, pay="PAID",
                 reason="Control mensual de diabetes"),
            dict(patient=patients[4], doctor=doctors[3], hour=12, status="CONFIRMED",
                 source="ALSENE", priority="NORMAL", amount=450.0, pay="PENDING",
                 reason="Seguimiento de hipertensión"),
            dict(patient=patients[5], doctor=doctors[1], hour=13, status="COMPLETED",
                 source="ALSENE", priority="NORMAL", amount=650.0, pay="PAID",
                 reason="Valoración cardiológica anual"),
            dict(patient=patients[6], doctor=doctors[4], hour=16, status="PENDING",
                 source="ALSENE", priority="NORMAL", amount=500.0, pay="PENDING",
                 reason="Consulta de primera vez"),
            dict(patient=patients[7], doctor=doctors[1], hour=17, status="CANCELLED",
                 source="ALSENE", priority="NORMAL", amount=650.0, pay="PENDING",
                 reason="Electrocardiograma de control"),
        ]
        for a in appointments:
            db.add(models.Appointment(
                patient_id=a["patient"].id,
                doctor_id=a["doctor"].id,
                scheduled_date=today.replace(hour=a["hour"]),
                duration_min=30,
                specialty=a["doctor"].specialty,
                reason=a["reason"],
                status=a["status"],
                source=a["source"],
                priority=a["priority"],
                amount=a["amount"],
                payment_status=a["pay"],
            ))

        # Citas próximas (mañana y pasado mañana)
        for offset, (pat, doc, hour) in enumerate([
            (patients[4], doctors[5], 10),
            (patients[6], doctors[2], 11),
            (patients[3], doctors[3], 9),
        ]):
            db.add(models.Appointment(
                patient_id=pat.id,
                doctor_id=doc.id,
                scheduled_date=(today + timedelta(days=1 + offset % 2)).replace(hour=hour),
                duration_min=30,
                specialty=doc.specialty,
                reason="Cita de seguimiento programada",
                status="PENDING",
                source="ALSENE",
                priority="NORMAL",
                amount=450.0,
                payment_status="PENDING",
            ))

        db.commit()
        return True
    finally:
        db.close()


if __name__ == "__main__":
    created = seed_database()
    if created:
        print("Base de datos sembrada correctamente (alsene_sitep.db).")
    else:
        print("La base de datos ya contiene datos; no se realizó el seed.")
