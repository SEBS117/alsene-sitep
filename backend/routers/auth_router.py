"""Endpoints de autenticación: login staff (email) y paciente (folio + PIN)."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import models
import schemas
from auth import create_access_token, verify_password
from database import get_db

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _token_response(user: models.User) -> schemas.TokenResponse:
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return schemas.TokenResponse(
        access_token=token,
        token_type="bearer",
        user=schemas.UserOut.model_validate(user),
    )


@router.post("/login", response_model=schemas.TokenResponse)
def login(payload: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_pw):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email o contraseña incorrectos",
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Usuario inactivo")
    return _token_response(user)


@router.post("/login-folio", response_model=schemas.TokenResponse)
def login_folio(payload: schemas.LoginFolioRequest, db: Session = Depends(get_db)):
    user = (
        db.query(models.User)
        .filter(models.User.folio == payload.folio.strip().upper())
        .first()
    )
    if not user or not verify_password(payload.pin, user.hashed_pw):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Folio o PIN incorrectos",
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Usuario inactivo")
    return _token_response(user)
