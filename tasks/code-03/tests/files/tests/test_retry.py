import pytest

from net.retry import retry


def flaky(failures, error=ConnectionError, value="ok"):
    calls = {"n": 0}

    def func():
        calls["n"] += 1
        if calls["n"] <= failures:
            raise error("boom")
        return value

    return func, calls


def test_returns_first_success():
    delays = []
    func, _ = flaky(0)
    assert retry(func, sleep=delays.append) == "ok"
    assert delays == []


def test_retries_then_succeeds():
    delays = []
    func, calls = flaky(2)
    assert retry(func, sleep=delays.append) == "ok"
    assert calls["n"] == 3
    assert delays == [0.5, 1.0]


def test_raises_after_the_last_attempt():
    delays = []
    func, calls = flaky(99)
    with pytest.raises(ConnectionError):
        retry(func, attempts=3, sleep=delays.append)
    assert calls["n"] == 3
    assert delays == [0.5, 1.0]


def test_does_not_retry_other_errors():
    delays = []
    func, calls = flaky(1, error=ValueError)
    with pytest.raises(ValueError):
        retry(func, sleep=delays.append)
    assert calls["n"] == 1
    assert delays == []


def test_delay_is_capped():
    delays = []
    func, _ = flaky(99)
    with pytest.raises(ConnectionError):
        retry(func, attempts=6, base_delay=1, max_delay=4, sleep=delays.append)
    assert delays == [1, 2, 4, 4, 4]
