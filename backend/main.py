"""Punto de entrada del backend ALSENE × SITEP (FastAPI)."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import models  # noqa: F401 — registra los modelos en Base.metadata
from database import Base, engine
from routers import appointments, auth_router, chatbot, doctors, patients, stats, vitals
from seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    if seed_database():
        print(">> Base de datos sembrada con datos de prueba.")
    yield


app = FastAPI(
    title="ALSENE × SITEP API",
    description="Telemonitoreo predictivo post-egreso + agendamiento médico inteligente",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(patients.router)
app.include_router(vitals.router)
app.include_router(appointments.router)
app.include_router(doctors.router)
app.include_router(chatbot.router)
app.include_router(stats.router)


@app.get("/")
def root():
    return {
        "system": "ALSENE × SITEP",
        "status": "online",
        "docs": "/docs",
    }
