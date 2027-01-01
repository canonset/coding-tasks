from datetime import datetime, timedelta


def _matches(field: str, value: int) -> bool:
    return field == "*" or int(field) == value


def next_runs(expression: str, after: datetime, count: int) -> list[datetime]:
    minute, hour, day, month, weekday = expression.split()
    runs = []
    t = after.replace(second=0, microsecond=0) + timedelta(minutes=1)
    stop = after + timedelta(days=366)
    while len(runs) < count and t <= stop:
        if (
            _matches(minute, t.minute)
            and _matches(hour, t.hour)
            and _matches(day, t.day)
            and _matches(month, t.month)
            and _matches(weekday, t.isoweekday() % 7)
        ):
            runs.append(t)
        t += timedelta(minutes=1)
    return runs
