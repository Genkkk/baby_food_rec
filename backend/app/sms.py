import random
from datetime import datetime, timedelta
from typing import Protocol


class VerificationService(Protocol):
    def send(self, phone: str) -> str: ...
    def verify(self, phone: str, code: str) -> bool: ...


class MockVerificationService:
    def __init__(self):
        self._codes: dict[str, tuple[str, datetime]] = {}

    def send(self, phone: str) -> str:
        code = f"{random.randint(0, 999999):06d}"
        self._codes[phone] = (code, datetime.now() + timedelta(minutes=5))
        return code

    def verify(self, phone: str, code: str) -> bool:
        entry = self._codes.get(phone)
        if not entry:
            return False
        stored, expiry = entry
        if datetime.now() > expiry or stored != code:
            return False
        del self._codes[phone]
        return True
