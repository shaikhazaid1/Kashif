"""Decide how strongly two reports are related (FR-11).
Shared evidence is required; similar message text only raises the confidence."""
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.reports.models import Indicator, IndicatorType, Report

# How much each kind of shared evidence counts
INDICATOR_WEIGHTS = {
    IndicatorType.iban: 0.50,     # the same bank account receives the money
    IndicatorType.phone: 0.50,
    IndicatorType.url: 0.50,
    IndicatorType.email: 0.50,
    IndicatorType.domain: 0.25,   # weaker: a domain can host many different pages
}
TEXT_WEIGHT = 0.50       # message similarity is a supporting indicator only
LINK_THRESHOLD = 0.50    # suggest a link from this confidence upwards


def shared_indicators(a: Report, b: Report) -> list[Indicator]:
    b_ids = {indicator.id for indicator in b.indicators}
    return [indicator for indicator in a.indicators if indicator.id in b_ids]


def text_similarities(new_text: str, other_texts: list[str]) -> list[float]:
    """Compare messages using groups of 3 to 5 characters.
    This works for Arabic and English, and still matches when a word is slightly changed."""
    if not other_texts:
        return []
    vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
    try:
        matrix = vectorizer.fit_transform([new_text, *other_texts])
    except ValueError:  # messages with no usable characters
        return [0.0] * len(other_texts)
    return cosine_similarity(matrix[0], matrix[1:])[0].tolist()


def score_candidates(new_report: Report, candidates: list[Report]) -> list[dict]:
    """Return the candidates that are related enough, strongest first."""
    similarities = text_similarities(new_report.message_text, [c.message_text for c in candidates])

    suggestions = []
    for candidate, similarity in zip(candidates, similarities):
        shared = shared_indicators(new_report, candidate)
        if not shared:
            continue  # similar text alone is never enough to link two reports

        evidence_score = sum(INDICATOR_WEIGHTS[indicator.type] for indicator in shared)
        confidence = round(min(1.0, evidence_score + TEXT_WEIGHT * similarity), 2)
        if confidence >= LINK_THRESHOLD:
            suggestions.append({
                "report": candidate,
                "confidence": confidence,
                "text_similarity": round(similarity, 2),
                "shared": shared,
            })

    return sorted(suggestions, key=lambda s: s["confidence"], reverse=True)