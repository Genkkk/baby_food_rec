from datetime import datetime, timedelta
from app.sms import MockVerificationService


def test_send_returns_6_digit_code():
    svc = MockVerificationService()
    code = svc.send("13800000000")
    assert len(code) == 6 and code.isdigit()


def test_verify_correct_code():
    svc = MockVerificationService()
    code = svc.send("13800000000")
    assert svc.verify("13800000000", code) is True


def test_verify_wrong_code():
    svc = MockVerificationService()
    svc.send("13800000000")
    assert svc.verify("13800000000", "000000") is False


def test_verify_unknown_phone():
    svc = MockVerificationService()
    assert svc.verify("13900000000", "123456") is False


def test_verify_one_time():
    svc = MockVerificationService()
    code = svc.send("13800000000")
    assert svc.verify("13800000000", code) is True
    assert svc.verify("13800000000", code) is False  # already consumed


def test_verify_expired():
    svc = MockVerificationService()
    code = svc.send("13800000000")
    # simulate expiry
    svc._codes["13800000000"] = (code, datetime.now() - timedelta(minutes=1))
    assert svc.verify("13800000000", code) is False
