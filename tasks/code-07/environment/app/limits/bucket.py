import time


class TokenBucket:
    def __init__(self, rate: float, capacity: int, clock=time.monotonic):
        self.rate = rate
        self.capacity = capacity
        self.clock = clock
        self.tokens = capacity
        self.start = clock()

    def allow(self, cost: int = 1) -> bool:
        self.tokens += (self.clock() - self.start) * self.rate
        if self.tokens >= cost:
            self.tokens -= cost
            return True
        return False
