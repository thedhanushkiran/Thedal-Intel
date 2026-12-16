import getpass
import sys

from sqlalchemy import select

from app.db import Base, SessionLocal, engine
from app.models import User
from app.schemas import UserCreate
from app.services.auth import DuplicateEmailError, create_user


def create_first_admin() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        existing_user = db.scalar(select(User.id).limit(1))
        if existing_user is not None:
            raise RuntimeError(
                "Bootstrap is only available when the user database is empty"
            )

        full_name = input("Administrator full name: ").strip()
        email = input("Administrator email: ").strip()
        password = getpass.getpass("Administrator password (12+ characters): ")
        confirmation = getpass.getpass("Confirm password: ")
        if password != confirmation:
            raise ValueError("Passwords do not match")

        account = UserCreate(
            full_name=full_name,
            email=email,
            password=password,
            role="admin",
        )
        try:
            user = create_user(db, account)
        except DuplicateEmailError as exc:
            raise RuntimeError("An account with this email already exists") from exc

    print(f"Administrator account created for {user.email}.")


def main() -> None:
    if len(sys.argv) != 2 or sys.argv[1] != "create-admin":
        raise SystemExit("Usage: python -m app.cli create-admin")
    create_first_admin()


if __name__ == "__main__":
    main()
