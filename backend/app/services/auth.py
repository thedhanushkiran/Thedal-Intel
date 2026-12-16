import base64
import binascii
import hashlib
import hmac
import secrets

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import User
from app.schemas import UserCreate

_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1
_HASH_LENGTH = 64


def hash_password(password: str) -> tuple[str, str]:
    salt = secrets.token_bytes(16)
    password_hash = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_HASH_LENGTH,
    )
    return base64.b64encode(salt).decode("ascii"), base64.b64encode(password_hash).decode("ascii")


def verify_password(password: str, salt_value: str, hash_value: str) -> bool:
    try:
        salt = base64.b64decode(salt_value, validate=True)
        expected_hash = base64.b64decode(hash_value, validate=True)
    except (ValueError, binascii.Error):
        return False
    if len(salt) != 16 or len(expected_hash) != _HASH_LENGTH:
        return False

    actual_hash = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_HASH_LENGTH,
    )
    return hmac.compare_digest(actual_hash, expected_hash)


class DuplicateEmailError(Exception):
    pass


def create_user(db: Session, account: UserCreate) -> User:
    existing_user = db.scalar(select(User.id).where(User.email == account.email))
    if existing_user is not None:
        raise DuplicateEmailError

    salt, password_hash = hash_password(account.password)
    user = User(
        full_name=account.full_name,
        email=account.email,
        password_salt=salt,
        password_hash=password_hash,
        role=account.role,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DuplicateEmailError from exc
    db.refresh(user)
    return user


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    user_id = request.session.get("user_id")
    if not isinstance(user_id, int):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        request.session.clear()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required",
        )
    return user
