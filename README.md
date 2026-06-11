# VitaIA: Tu salud, acompañada por inteligencia — Prototipo Funcional

**VitaIA** es un sistema unificado de **telemonitoreo predictivo post-egreso (módulo SITEP)**
y **agendamiento médico inteligente con chatbot**.

- El módulo **SITEP** captura signos vitales diarios, calcula el índice de riesgo **P(R)**
  y muestra un semáforo de triage (GREEN / YELLOW / RED) en el dashboard clínico.
- **VitaIA** permite agendar, confirmar y cancelar citas médicas, con un chatbot
  de reglas (sin LLM externo).
- **Integración clave:** cuando una nueva lectura hace que P(R) ≥ 0.70 (nivel RED),
  el backend crea **automáticamente una cita urgente** (`source=SITEP_AUTO`,
  `priority=URGENT`) para el día siguiente a las 10:00 y el frontend muestra la alerta.

## Stack

| Capa | Tecnología |
|------|-----------|
| Backend | Python 3.11 · FastAPI · SQLite (SQLAlchemy 2) · JWT (python-jose) |
| Frontend | React 18 · Vite 5 · Tailwind CSS 3 · Recharts · react-router v6 |

## Cómo ejecutar

```bash
# Backend (terminal 1)
cd alsene-sitep/backend
pip install -r requirements.txt
python seed.py    # opcional: main.py lo ejecuta automáticamente en el startup
uvicorn main:app --reload --port 8000

# Frontend (terminal 2)
cd alsene-sitep/frontend
npm install
npm run dev

# Abrir en el navegador
# http://localhost:5173
# Documentación del API: http://localhost:8000/docs
```

> En Windows, si `python`/`pip` no están en el PATH, usa la ruta completa, p. ej.
> `%LOCALAPPDATA%\Programs\Python\Python311\python.exe -m pip install -r requirements.txt`
> y `%LOCALAPPDATA%\Programs\Python\Python311\python.exe -m uvicorn main:app --reload --port 8000`.

## Credenciales de prueba

| Rol | Acceso |
|-----|--------|
| STAFF | `medina@umb.mx` / `medina123` (también `admin@umb.mx`/`admin123`, `mendoza@umb.mx`/`mendoza123`) |
| PACIENTE | Folio `SITEP-2026-0847` / PIN `1234` (todos los pacientes usan PIN `1234`) |

## Demo en vivo: integración SITEP → VitaIA

El paciente **Héctor Salinas Ortega — folio `SITEP-2026-0854`** está sembrado con
**P(R) = 0.69**, justo debajo del umbral RED (0.70):

1. Inicia sesión como paciente (`SITEP-2026-0854` / PIN `1234`) o como STAFF y
   abre su detalle.
2. Registra una lectura alta, por ejemplo: **TA 182/100, glucosa 260, pulso 105**.
3. P(R) cruza el umbral → el sistema crea **automáticamente la cita urgente**
   y muestra la alerta roja (en el portal del paciente y como notificación).
4. La cita aparece de inmediato en *Agenda* y en el *Panel de Citas* con el badge
   **SITEP / URGENTE**.

## Estructura

```
alsene-sitep/
├── backend/        FastAPI + SQLite (alsene_sitep.db se crea solo)
│   ├── main.py             arranque, CORS y seed automático
│   ├── database.py         engine + sesión SQLAlchemy
│   ├── models.py           users, doctors, patients, vital_signs, appointments
│   ├── schemas.py          modelos Pydantic
│   ├── auth.py             JWT HS256 (8h) + roles STAFF/PATIENT
│   ├── risk_engine.py      cálculo de P(R) y semáforo
│   ├── seed.py             datos demo (ejecutable independiente)
│   └── routers/            auth, patients, vitals, appointments, doctors,
│                           chatbot, stats
└── frontend/       React + Vite + Tailwind (puerto 5173)
    └── src/
        ├── pages/          Login, Dashboard, PatientDetail, Appointments,
        │                   Doctors, AdminPanel, PatientPortal
        └── components/     Sidebar, TopBar, RiskBadge, VitalsChart,
                            PatientCard, AppointmentCard, ChatBot
```

## Decisiones tomadas ante ambigüedades de la especificación

1. **Paciente demo bajo el umbral.** La especificación original sembraba 7 pacientes,
   ninguno con P(R) cercano a 0.70. Se agregó un 8º paciente
   (`SITEP-2026-0854`, Héctor Salinas) con 4 comorbilidades y vitales estables que
   producen exactamente **P(R) = 0.69**, para demostrar en vivo el disparo de la
   cita urgente.
2. **Routers extra.** El chatbot y las estadísticas viven en
   `routers/chatbot.py` y `routers/stats.py` (la estructura original solo listaba
   5 routers); mantiene cada dominio separado sin cambiar ningún endpoint.
3. **`bcrypt==4.0.1` agregado a requirements.** `passlib 1.7.4` es incompatible
   con bcrypt ≥ 4.1 (error `__about__`); se fijó la última versión compatible.
4. **Usuarios PATIENT.** Cada paciente sembrado tiene un usuario con su folio y
   PIN `1234` hasheado con bcrypt (la spec solo definía el formato de login).
5. **Login del paciente.** `POST /api/auth/login-folio` valida el PIN contra el
   hash del usuario ligado al folio; el folio es case-insensitive.
6. **Médico de la cita automática** (`get_primary_doctor`): cardiólogo si el
   paciente tiene cardiopatía; si no, Urgencias y Triage; como último recurso el
   primer médico activo.
7. **Cita urgente solo en transición a RED.** La cita automática se crea cuando el
   nivel pasa a RED desde otro nivel (evita duplicar citas con cada lectura RED
   consecutiva), tal como sugiere el pseudocódigo de la spec.
8. **Horarios de médicos.** Todos los médicos se siembran con horario
   L–V 09:00–17:00 en slots de 30 min (JSON en la columna `schedule`).
9. **Filtro de fecha en citas.** El query param se llama `date_filter`
   (`/api/appointments?date_filter=YYYY-MM-DD`) para no chocar con el tipo `date`
   de Python.
10. **`"type": "module"` omitido en package.json** para que los configs CommonJS
    de Tailwind/PostCSS (`module.exports`, como los define la spec) funcionen.
11. **Ruta `/doctors`.** La spec lista la página `Doctors.jsx` pero no su ruta;
    se montó en `/doctors` (solo STAFF) con consulta de disponibilidad por fecha.
12. **Estado del chatbot en memoria.** Las sesiones del chatbot viven en un
    diccionario del proceso (suficiente para el prototipo; se pierde al reiniciar).
