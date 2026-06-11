"""Motor de riesgo SITEP: cálculo de P(R) y clasificación semáforo."""


def calculate_risk(patient, vitals_list):
    """Calcula P(R) en [0.0, 1.0] y el nivel de triage.

    `vitals_list` debe venir ordenada cronológicamente (la más reciente al final).
    Retorna (score, level) con level en {"GREEN", "YELLOW", "RED"}.
    """
    if not vitals_list:
        return 0.10, "GREEN"

    latest = vitals_list[-1]  # Lectura más reciente
    score = 0.0

    # 1. TENSIÓN ARTERIAL SISTÓLICA (peso: 0.30)
    ta = latest.ta_systolic
    if ta >= 180:
        ta_score = 1.00
    elif ta >= 160:
        ta_score = 0.80
    elif ta >= 140:
        ta_score = 0.50
    elif ta >= 130:
        ta_score = 0.25
    else:
        ta_score = 0.05
    score += ta_score * 0.30

    # 2. GLUCOSA (peso: 0.25)
    gl = latest.glucose
    if gl >= 300:
        gl_score = 1.00
    elif gl >= 250:
        gl_score = 0.80
    elif gl >= 180:
        gl_score = 0.50
    elif gl >= 140:
        gl_score = 0.25
    else:
        gl_score = 0.05
    score += gl_score * 0.25

    # 3. PULSO (peso: 0.15)
    pu = latest.pulse
    if pu >= 120 or pu <= 45:
        pu_score = 1.00
    elif pu >= 100 or pu <= 55:
        pu_score = 0.60
    elif pu >= 90 or pu <= 60:
        pu_score = 0.20
    else:
        pu_score = 0.05
    score += pu_score * 0.15

    # 4. COMORBILIDADES (peso: 0.20)
    comorbidity_count = sum([
        bool(patient.diabetes),
        bool(patient.hypertension),
        bool(patient.smoking),
        bool(patient.heart_disease),
        bool(patient.ckd),
    ])
    score += (comorbidity_count / 5) * 0.20

    # 5. TENDENCIA ASCENDENTE (peso: 0.10)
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
