import re
from datetime import datetime, timedelta, timezone

KEYWORDS = [
    "java developer", "c2c", "bench", "sales",
    "w2", "full-time", "hotlist"
]
EMAIL_PATTERN = re.compile(
    r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"
)

def analyze_post(post, hours=24):
    text = str(post.get("post_text", "")).strip()
    country = str(post.get("country", "")).strip().upper()
    posted_value = post.get("posted_at", "")

    if not text or not posted_value:
        return None

    try:
        posted_at = datetime.fromisoformat(str(posted_value).replace("Z", "+00:00"))
        if posted_at.tzinfo is None:
            return None
        posted_at = posted_at.astimezone(timezone.utc)
    except (ValueError, TypeError):
        return None

    now = datetime.now(timezone.utc)
    if posted_at > now or posted_at < now - timedelta(hours=hours):
        return None
    if country not in {"US", "USA", "UNITED STATES"}:
        return None

    lowered = text.lower()
    matched = [word for word in KEYWORDS if word in lowered]
    if not matched:
        return None

    emails = sorted(set(EMAIL_PATTERN.findall(text)))
    return {
        "post_text": text,
        "country": "USA",
        "posted_at": posted_at.isoformat(),
        "post_url": str(post.get("post_url", "")).strip(),
        "matched_keywords": matched,
        "emails": emails
    }
