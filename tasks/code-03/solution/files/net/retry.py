import time


def retry(func, attempts=3, base_delay=0.5, max_delay=8.0, retry_on=(ConnectionError,), sleep=time.sleep):
    for i in range(attempts):
        try:
            return func()
        except retry_on:
            if i == attempts - 1:
                raise
            sleep(min(base_delay * 2 ** i, max_delay))
