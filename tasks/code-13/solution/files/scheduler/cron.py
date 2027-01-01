import calendar
import re
from datetime import date, datetime, time, timedelta

MONTHS = {name: number for number, name in enumerate("JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(), start=1)}
WEEKDAYS = {name: number for number, name in enumerate("SUN MON TUE WED THU FRI SAT".split())}
HORIZON = timedelta(days=5 * 366)


def _number(text: str) -> int:
    if not re.fullmatch(r"[0-9]+", text):
        raise ValueError(f"not a number: {text!r}")
    return int(text)


def _value(text: str, low: int, high: int, names: dict[str, int]) -> int:
    value = names[text.upper()] if text.upper() in names else _number(text)
    if not low <= value <= high:
        raise ValueError(f"{text!r} is outside {low}-{high}")
    return value


def _values(field: str, low: int, high: int, names: dict[str, int] | None = None) -> set[int]:
    names = names or {}
    values: set[int] = set()
    for item in field.split(","):
        base, slash, step_text = item.partition("/")
        step = _number(step_text) if slash else 1
        if step == 0:
            raise ValueError("a step must be at least 1")
        if base == "*":
            start, end = low, high
        elif "-" in base:
            first, _, last = base.partition("-")
            start, end = _value(first, low, high, names), _value(last, low, high, names)
            if start > end:
                raise ValueError(f"range {base!r} runs backwards")
        else:
            start = _value(base, low, high, names)
            end = high if slash else start
        values.update(range(start, end + 1, step))
    return values


def _weekday_near(day: date, n: int, month_length: int) -> int | None:
    """The day of day's month that is the weekday nearest to day n, never leaving the month."""
    if n > month_length:
        return None
    weekday = date(day.year, day.month, n).weekday()
    if weekday == 5:
        return n - 1 if n > 1 else n + 2
    if weekday == 6:
        return n + 1 if n < month_length else n - 2
    return n


class _Schedule:
    def __init__(self, expression: str):
        fields = expression.split()
        if len(fields) != 5:
            raise ValueError("a cron expression has five fields")
        minute, hour, dom, month, dow = fields
        self.minutes = sorted(_values(minute, 0, 59))
        self.hours = sorted(_values(hour, 0, 23))
        self.months = _values(month, 1, 12, MONTHS)
        self.dom_star, self.dow_star = dom == "*", dow == "*"
        self.last_day = self.last_weekday = False
        self.nearest: set[int] = set()
        days = []
        for item in dom.split(","):
            if item.upper() == "L":
                self.last_day = True
            elif item.upper() == "LW":
                self.last_weekday = True
            elif re.fullmatch(r"[0-9]+[Ww]", item):
                self.nearest.add(_value(item[:-1], 1, 31, {}))
            else:
                days.append(item)
        self.days = _values(",".join(days), 1, 31) if days else set()
        self.weekdays: set[int] = set()
        self.nth: set[tuple[int, int]] = set()
        self.last_weekdays: set[int] = set()
        plain = []
        for item in dow.split(","):
            nth = re.fullmatch(r"(.+)#(.+)", item)
            last = re.fullmatch(r"(.+)[Ll]", item)
            if nth:
                k = _number(nth.group(2))
                if not 1 <= k <= 5:
                    raise ValueError("#k needs k from 1 to 5")
                self.nth.add((_value(nth.group(1), 0, 7, WEEKDAYS) % 7, k))
            elif last and item.upper() != "L":
                self.last_weekdays.add(_value(last.group(1), 0, 7, WEEKDAYS) % 7)
            else:
                plain.append(item)
        if plain:
            self.weekdays = {value % 7 for value in _values(",".join(plain), 0, 7, WEEKDAYS)}

    def day_matches(self, day: date) -> bool:
        if day.month not in self.months:
            return False
        month_length = calendar.monthrange(day.year, day.month)[1]
        dom_ok = (
            day.day in self.days
            or (self.last_day and day.day == month_length)
            or (self.last_weekday and day.day == _weekday_near(day, month_length, month_length))
            or any(day.day == _weekday_near(day, n, month_length) for n in self.nearest)
        )
        weekday = day.isoweekday() % 7
        dow_ok = (
            weekday in self.weekdays
            or (weekday, (day.day - 1) // 7 + 1) in self.nth
            or (weekday in self.last_weekdays and day.day + 7 > month_length)
        )
        if self.dom_star and self.dow_star:
            return True
        if self.dom_star:
            return dow_ok
        if self.dow_star:
            return dom_ok
        return dom_ok or dow_ok


def next_runs(expression: str, after: datetime, count: int) -> list[datetime]:
    schedule = _Schedule(expression)
    first = after.replace(second=0, microsecond=0) + timedelta(minutes=1)
    limit = after + HORIZON
    runs: list[datetime] = []
    day = first.date()
    while datetime.combine(day, time()) <= limit:
        if schedule.day_matches(day):
            for hour in schedule.hours:
                for minute in schedule.minutes:
                    run = datetime.combine(day, time(hour, minute))
                    if run < first:
                        continue
                    if run > limit:
                        break
                    runs.append(run)
                    if len(runs) == count:
                        return runs
        day += timedelta(days=1)
    raise ValueError(f"fewer than {count} runs within 5 years")
