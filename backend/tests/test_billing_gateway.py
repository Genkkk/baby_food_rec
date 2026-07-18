from app.billing import gateway
from app.billing.gateway import MockPaymentGateway, get_payment_gateway


def test_get_payment_gateway_defaults_to_mock(monkeypatch):
    # settings.payment_provider 默认 "mock"
    gw = get_payment_gateway()
    assert isinstance(gw, MockPaymentGateway)


def test_mock_create_payment_returns_intent():
    gw = MockPaymentGateway()
    intent = gw.create_payment(_order_stub())
    assert intent.provider_order_id.startswith("MOCK")
    assert intent.pay_url is None  # mock 无真实支付页


def test_mock_parse_callback_trusts_payload():
    gw = MockPaymentGateway()
    cb = gw.parse_callback({"order_no": "BFR123", "provider_order_id": "MOCK1"}, {})
    assert cb.order_no == "BFR123"
    assert cb.success is True


class _Stub:
    pass


def _order_stub():
    o = _Stub()
    o.order_no = "BFR123"
    return o
