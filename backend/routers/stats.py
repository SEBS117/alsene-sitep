"""Endpoint de estadísticas para el dashboard."""
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
import schemas
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="/api/stats", tags=["stats"])


@router.get("/overview", response_model=schemas.StatsOverview)
def stats_overview(
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    active = db.query(models.Patient).filter(models.Patient.is_active == True)  # noqa: E712
    total_patients = active.count()
    red_count = active.filter(models.Patient.risk_level == "RED").count()
    yellow_count = active.filter(models.Patient.risk_level == "YELLOW").count()
    green_count = active.filter(models.Patient.risk_level == "GREEN").count()

    start = datetime.combine(date.today(), datetime.min.time())
    end = start + timedelta(days=1)
    today_q = db.query(models.Appointment).filter(
        models.Appointment.scheduled_date >= start,
        models.Appointment.scheduled_date < end,
    )
    today_appointments = today_q.count()
    completed_today = today_q.filter(models.Appointment.status == "COMPLETED").count()
    revenue_today = (
        db.query(func.coalesce(func.sum(models.Appointment.amount), 0.0))
        .filter(
            models.Appointment.scheduled_date >= start,
            models.Appointment.scheduled_date < end,
            models.Appointment.payment_status == "PAID",
        )
        .scalar()
    )

    return schemas.StatsOverview(
        total_patients=total_patients,
        red_count=red_count,
        yellow_count=yellow_count,
        green_count=green_count,
        today_appointments=today_appointments,
        completed_today=completed_today,
        revenue_today=float(revenue_today or 0.0),
    )
