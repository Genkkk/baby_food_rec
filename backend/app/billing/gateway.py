from dataclasses import dataclass
from typing import Protocol

from app.config import settings


@dataclass(frozen=True)
class PaymentIntent:
    provider_order_id: str
    pay_url: str | None        # mock=None;真实通道=支付页/H5 url


@dataclass(frozen=True)
class CallbackResult:
    order_no: str
    success: bool
    provider_order_id: str | None


class PaymentGateway(Protocol):
    """支付通道抽象。本期仅 MockPaymentGateway;真实微信/支付宝到位后
    各加一个实现(其 parse_callback 内做签名校验),路由/UI 不变。"""
    name: str

    def create_payment(self, order) -> PaymentIntent: ...

    def parse_callback(self, payload: dict, headers: dict) -> CallbackResult: ...


class MockPaymentGateway:
    """模拟通道:create_payment 即时可付(无真实 pay_url);parse_callback
    直接信任 payload(无验签)。供自助 POST /orders/{no}/pay 调用。"""
    name = "mock"

    def create_payment(self, order) -> PaymentIntent:
        return PaymentIntent(provider_order_id=f"MOCK{order.order_no}", pay_url=None)

    def parse_callback(self, payload: dict, headers: dict) -> CallbackResult:
        return CallbackResult(
            order_no=payload["order_no"],
            success=bool(payload.get("success", True)),
            provider_order_id=payload.get("provider_order_id"),
        )


def get_payment_gateway() -> PaymentGateway:
    """FastAPI 依赖:按 settings.payment_provider 返回通道实例。"""
    if settings.payment_provider == "mock":
        return MockPaymentGateway()
    raise NotImplementedError(
        f"payment provider {settings.payment_provider!r} not implemented yet"
    )
