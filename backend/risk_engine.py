"""Motor de riesgo SITEP: cálculo de P(R) y clasificación semáforo."""
# Fuentes: IMSS (2014), Guía de Triage ISSSTE, ADA, NEWS 2
# Documento: SITEP - UMB Jiquipilco, 2026
#
# Parámetros por variable:
#   TA sistólica  (peso 0.35) — Tabla IMSS 2014 + Guía Triage ISSSTE
#   TA diastólica (peso 0.15) — Tabla IMSS 2014
#   Glucosa       (peso 0.25) — Tabla 2 del documento + IMSS/ADA (diabéticos)
#   Pulso         (peso 0.15) — Tabla 2 del documento + NEWS 2
#   Comorbilidades(peso 0.10)
#   Tendencia     (peso 0.10)


def calculate_risk(patient, vitals_list):
    """Calcula P(R) en [0.0, 1.0] y el nivel de triage.

    `vitals_list` debe venir ordenada cronológicamente (la más reciente al final).
    Retorna (score, level) con level en {"GREEN", "YELLOW", "RED"}.
    """
    if not vitals_list:
        return 0.10, "GREEN"

    latest = vitals_list[-1]  # Lectura más reciente
    score = 0.0

    # 1. TENSIÓN ARTERIAL SISTÓLICA (peso: 0.35) — IMSS 2014 / Triage ISSSTE
    ta = latest.ta_systolic
    if ta < 90:
        ta_score = 1.00       # Rojo crítico: colapso/hipotensión
    elif ta < 120:
        ta_score = 0.00       # Verde óptimo
    elif ta <= 129:
        ta_score = 0.10       # Verde normal
    elif ta <= 139:
        ta_score = 0.40       # Amarillo: normal alta
    elif ta <= 159:
        ta_score = 0.70       # Rojo: HTA grado 1
    elif ta <= 179:
        ta_score = 0.85       # Rojo: HTA grado 2
    else:
        ta_score = 1.00       # Rojo: HTA grado 3 (>= 180)
    score += ta_score * 0.35

    # 2. TENSIÓN ARTERIAL DIASTÓLICA (peso: 0.15) — IMSS 2014
    ta_dia = latest.ta_diastolic
    if ta_dia < 60:
        ta_dia_score = 1.00   # Rojo crítico
    elif ta_dia < 80:
        ta_dia_score = 0.00
    elif ta_dia <= 84:
        ta_dia_score = 0.10
    elif ta_dia <= 89:
        ta_dia_score = 0.40
    elif ta_dia <= 99:
        ta_dia_score = 0.70
    elif ta_dia <= 109:
        ta_dia_score = 0.85
    else:
        ta_dia_score = 1.00   # >= 110
    score += ta_dia_score * 0.15

    # 3. GLUCOSA (peso: 0.25) — Tabla 2 + IMSS/ADA para diabéticos
    gl = latest.glucose
    if gl < 70:
        gl_score = 1.00       # Rojo: hipoglucemia crítica
    elif gl <= 80:
        gl_score = 0.60       # Amarillo: límite bajo
    elif gl <= 125:
        gl_score = 0.00       # Verde: rango normal
    elif gl <= 159:
        gl_score = 0.20       # Verde-Amarillo: elevada
    elif gl <= 190:
        gl_score = 0.50       # Amarillo: riesgo moderado
    elif gl <= 200:
        gl_score = 0.75       # Amarillo alto
    else:
        gl_score = 1.00       # Rojo: alerta crítica (> 200)
    score += gl_score * 0.25

    # 4. PULSO / FRECUENCIA CARDÍACA (peso: 0.15) — Tabla 2 + NEWS 2
    pu = latest.pulse
    if pu <= 40:
        pu_score = 1.00       # Rojo: bradicardia crítica
    elif pu <= 60:
        pu_score = 0.80       # Amarillo: bradicardia
    elif pu <= 100:
        pu_score = 0.00       # Verde: normal
    elif pu <= 110:
        pu_score = 0.50       # Amarillo: taquicardia leve
    elif pu <= 130:
        pu_score = 0.80       # Amarillo-Rojo: NEWS 2 = 2 pts
    else:
        pu_score = 1.00       # Rojo: taquicardia crítica (> 130)
    score += pu_score * 0.15

    # 5. COMORBILIDADES (peso: 0.10)
    comorbidity_count = sum([
        bool(patient.diabetes),
        bool(patient.hypertension),
        bool(patient.smoking),
        bool(patient.heart_disease),
        bool(patient.ckd),
    ])
    score += (comorbidity_count / 5) * 0.10

    # 6. TENDENCIA ASCENDENTE (peso: 0.10)
    if len(vitals_list) >= 3:
        recent = vitals_list[-3:]
        ta_delta = recent[-1].ta_systolic - recent[0].ta_systolic
        gl_delta = recent[-1].glucose - recent[0].glucose
        if ta_delta > 20 or gl_delta > 60:
            score += 0.10
        elif ta_delta > 10 or gl_delta > 30:
            score += 0.05

    score = min(score, 1.0)

    # Clasificación semáforo
    if score >= 0.70:
        level = "RED"
    elif score >= 0.35:
        level = "YELLOW"
    else:
        level = "GREEN"

    return round(score, 2), level


def risk_trend(vitals_list, patient):
    """Tendencia simple del riesgo comparando última lectura vs. 3 lecturas atrás."""
    if len(vitals_list) < 2:
        return "stable"
    window = vitals_list[-3:] if len(vitals_list) >= 3 else vitals_list
    prev_score, _ = calculate_risk(patient, vitals_list[: -(len(window) - 1) or None])
    curr_score, _ = calculate_risk(patient, vitals_list)
    if curr_score > prev_score + 0.02:
        return "up"
    if curr_score < prev_score - 0.02:
        return "down"
    return "stable"
