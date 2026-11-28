from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy.orm import Session

from backend.models import ActivityEvent, FocusProfile, FocusSession


def utc_boundary(day: date, end_of_day: bool = False) -> datetime:
    boundary_time = time.max if end_of_day else time.min
    return datetime.combine(day, boundary_time, tzinfo=timezone.utc)


def previous_period(start: date, end: date) -> tuple[date, date]:
    length = (end - start).days + 1
    return start - timedelta(days=length), start - timedelta(days=1)


class AnalyticsService:
    def __init__(self, db: Session):
        self.db = db

    def sessions_in_range(self, start: date, end: date) -> list[FocusSession]:
        return (
            self.db.query(FocusSession)
            .filter(
                FocusSession.start_time >= utc_boundary(start),
                FocusSession.start_time <= utc_boundary(end, True),
            )
            .all()
        )

    def events_in_range(self, start: date, end: date) -> list[ActivityEvent]:
        return (
            self.db.query(ActivityEvent)
            .filter(
                ActivityEvent.timestamp >= utc_boundary(start),
                ActivityEvent.timestamp <= utc_boundary(end, True),
            )
            .all()
        )

    def aggregate(self, start: date, end: date) -> dict:
        sessions = self.sessions_in_range(start, end)
        events = self.events_in_range(start, end)
        profiles = {
            profile.id: profile.name
            for profile in self.db.query(FocusProfile).all()
        }

        completed = [session for session in sessions if session.status == "completed"]
        interrupted = [
            session
            for session in sessions
            if session.status in {"interrupted", "ended"}
        ]
        total_seconds = sum(float(session.actual_duration or 0) for session in sessions)
        total_days = (end - start).days + 1
        active_days = {
            session.start_time.date() for session in sessions
            if float(session.actual_duration or 0) > 0
        }

        daily_seconds = defaultdict(float)
        profile_seconds = defaultdict(float)
        profile_counts = Counter()
        for session in sessions:
            day = session.start_time.date()
            seconds = float(session.actual_duration or 0)
            daily_seconds[day.isoformat()] += seconds
            profile_name = profiles.get(session.profile_id, f"Profile {session.profile_id}")
            profile_seconds[profile_name] += seconds
            profile_counts[profile_name] += 1

        daily_trend = []
        cursor = start
        while cursor <= end:
            seconds = daily_seconds.get(cursor.isoformat(), 0.0)
            daily_trend.append({
                "date": cursor.isoformat(),
                "seconds": round(seconds, 2),
                "minutes": round(seconds / 60, 2),
            })
            cursor += timedelta(days=1)

        blocked_attempts = [
            event for event in events
            if event.event_type in {"blocked_attempt", "blocked_website"}
        ]
        youtube_attempts = [
            event for event in events
            if event.event_type in {"restricted_youtube", "youtube_attempt"}
        ]
        overrides = [
            event for event in events
            if event.event_type == "emergency_override"
        ]

        distracting = Counter(
            event.website_domain
            for event in blocked_attempts
            if event.website_domain
        )
        top_distractions = [
            {"domain": domain, "attempts": count}
            for domain, count in distracting.most_common(10)
        ]

        previous_start, previous_end = previous_period(start, end)
        previous_sessions = self.sessions_in_range(previous_start, previous_end)
        previous_seconds = sum(
            float(session.actual_duration or 0)
            for session in previous_sessions
        )
        previous_completed = sum(
            1 for session in previous_sessions
            if session.status == "completed"
        )

        completed_count = len(completed)
        interrupted_count = len(interrupted)
        completion_rate = (
            round(completed_count / len(sessions) * 100, 2)
            if sessions
            else 0.0
        )
        consistency = (
            round(len(active_days) / total_days * 100, 2)
            if total_days
            else 0.0
        )
        average_daily_seconds = total_seconds / total_days if total_days else 0

        recommendations = []
        if completion_rate < 70:
            recommendations.append("Try shorter preset durations to improve session completion.")
        if blocked_attempts:
            recommendations.append("Most blocking triggers occurred on "
                                   f"{top_distractions[0]['domain'] if top_distractions else 'restricted sites'}.")
        if consistency < 50:
            recommendations.append("Schedule one shorter focus block on each planned day.")
        if not recommendations:
            recommendations.append("Your focus data is consistent. Keep the current routine.")

        return {
            "period": {"start": start.isoformat(), "end": end.isoformat()},
            "total_focus_seconds": round(total_seconds, 2),
            "total_focus_hours": round(total_seconds / 3600, 2),
            "average_daily_seconds": round(average_daily_seconds, 2),
            "average_daily_minutes": round(average_daily_seconds / 60, 2),
            "completed_sessions": completed_count,
            "interrupted_sessions": interrupted_count,
            "total_sessions": len(sessions),
            "completion_rate": completion_rate,
            "focus_consistency": consistency,
            "blocked_attempts": len(blocked_attempts),
            "restricted_youtube_attempts": len(youtube_attempts),
            "emergency_overrides": len(overrides),
            "daily_trend": daily_trend,
            "profile_distribution": [
                {
                    "profile": name,
                    "seconds": round(seconds, 2),
                    "sessions": profile_counts[name],
                }
                for name, seconds in profile_seconds.items()
            ],
            "top_distractions": top_distractions,
            "previous_period": {
                "total_focus_seconds": round(previous_seconds, 2),
                "completed_sessions": previous_completed,
                "change_seconds": round(total_seconds - previous_seconds, 2),
            },
            "recommendations": recommendations,
        }

    def weekly(self, as_of: date) -> dict:
        start = as_of - timedelta(days=as_of.weekday())
        end = start + timedelta(days=6)
        if end > date.today():
            end = date.today()
        data = self.aggregate(start, end)
        data["report_type"] = "weekly"
        return data

    def monthly(self, as_of: date) -> dict:
        start = as_of.replace(day=1)
        next_month = (
            start.replace(year=start.year + 1, month=1)
            if start.month == 12
            else start.replace(month=start.month + 1)
        )
        end = min(next_month - timedelta(days=1), date.today())
        data = self.aggregate(start, end)
        data["report_type"] = "monthly"
        return data
