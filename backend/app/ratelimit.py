"""进程内固定窗口限流(够用到几 k DAU)。scale 后换 Redis 后端,接口不变。

注意:多进程部署时每个 worker 各算一份 → 实际上限 = max_calls × worker 数。
够用于防脚本;精确全局限流留待 Redis。

设计:
- `rate_limit(*, key, max_calls, window_seconds)` 是一个 FastAPI 依赖工厂。
  `key` 是 `Request -> str` 的回调(取 user_id / IP / phone …),每次命中时
  被调用,用以分桶。
- 超限 → `HTTPException(429)`,detail 为中文用户可读文案。
- 窗口以 `time.monotonic()` 为时钟(不受系统时间回拨影响);每次 `hit` 会
  先清理当前 key 桶里过期的记录,再判断是否超限。
- 线程安全:单 `_Window` 内一把 `threadlib.Lock` 保护 buckets dict。
"""
import time
from collections import defaultdict
from threading import Lock

from fastapi import HTTPException, Request


class _Window:
    def __init__(self, max_calls: int, window_seconds: int):
        self.max = max_calls
        self.window = window_seconds
        self._buckets: dict[str, list[float]] = defaultdict(list)
        self._lock = Lock()

    def hit(self, key: str) -> bool:
        """记录一次命中。允许 → True;超限 → False。

        每次都先丢掉当前 key 桶里窗口外的旧时间戳,再判断剩余数量。
        """
        now = time.monotonic()
        cutoff = now - self.window
        with self._lock:
            bucket = [t for t in self._buckets[key] if t > cutoff]
            if len(bucket) >= self.max:
                self._buckets[key] = bucket
                return False
            bucket.append(now)
            self._buckets[key] = bucket
            return True


def rate_limit(*, key, max_calls: int, window_seconds: int):
    """FastAPI 依赖工厂。

    Parameters
    ----------
    key:
        ``Request -> str`` 回调。同 key 共享一个桶,不同 key 互不影响。
    max_calls:
        窗口内允许的命中次数。到达即被拒,后续请求返回 429。
    window_seconds:
        固定窗口长度(秒)。窗口过后桶自然清空。

    Returns
    -------
    FastAPI 依赖函数。直接 ``Depends(rate_limit(...))`` 即可。
    """
    win = _Window(max_calls, window_seconds)

    def _dep(request: Request) -> None:
        k = key(request)
        if not win.hit(k):
            raise HTTPException(status_code=429, detail="操作过于频繁,请稍后再试")

    return _dep
