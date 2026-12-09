
import re
from datetime import datetime, timedelta, timezone

KEYWORDS = [
    "java developer",
    "web development",
    "frontend",
    "backend",
    "python",
    "javascript",
    "html",
    "css",
    "react",
    "internship",
    "software developer",
    "full-time",
    "c2c",
    "bench",
    "sales",
    "w2",
    "hotlist"
]

EMAIL_PATTERN = re.compile(
    r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"
)

COUNTRY_MAP = {
    "INDIA": "India",
    "IN": "India",
    "US": "USA",
    "USA": "USA",
    "UNITED STATES": "USA",
    "CANADA": "Canada",
    "CA": "Canada"
}

def analyze_post(post, hours=24):
    text = str(post.get("post_text", "")).strip()
    country_input = str(post.get("country", "")).strip().upper()
    posted_value = post.get("posted_at", "")

    if not text or not posted_value:
        return None

    country = COUNTRY_MAP.get(country_input)

    if not country:
        return None

    try:
        posted_at = datetime.fromisoformat(
            str(posted_value).replace("Z", "+00:00")
        )

        if posted_at.tzinfo is None:
            return None

        posted_at = posted_at.astimezone(timezone.utc)

    except (ValueError, TypeError):
        return None

    now = datetime.now(timezone.utc)

    if posted_at > now or posted_at < now - timedelta(hours=hours):
        return None

    lowered = text.lower()

    matched = [
        word for word in KEYWORDS
        if word in lowered
    ]

    if not matched:
        return None

    emails = sorted(set(EMAIL_PATTERN.findall(text)))

    return {
        "post_text": text,
        "country": country,
        "posted_at": posted_at.isoformat(),
        "post_url": str(post.get("post_url", "")).strip(),
        "matched_keywords": matched,
        "emails": emails
    }
