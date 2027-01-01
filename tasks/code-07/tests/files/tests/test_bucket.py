from limits.bucket import TokenBucket


class FakeClock:
    def __init__(self):
        self.now = 0.0

    def __call__(self):
        return self.now


def test_burst_up_to_capacity():
    clock = FakeClock()
    bucket = TokenBucket(rate=1, capacity=3, clock=clock)
    assert [bucket.allow() for _ in range(4)] == [True, True, True, False]


def test_cost_above_one():
    bucket = TokenBucket(rate=1, capacity=5, clock=FakeClock())
    assert bucket.allow(cost=5)
    assert not bucket.allow()


def test_refills_only_for_elapsed_time():
    clock = FakeClock()
    bucket = TokenBucket(rate=1, capacity=3, clock=clock)
    for _ in range(3):
        bucket.allow()
    clock.now = 1.0
    assert bucket.allow()
    assert not bucket.allow()


def test_never_exceeds_capacity_after_idle():
    clock = FakeClock()
    bucket = TokenBucket(rate=10, capacity=3, clock=clock)
    clock.now = 100.0
    assert [bucket.allow() for _ in range(4)] == [True, True, True, False]
