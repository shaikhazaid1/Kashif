from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.reports.models import Report

def shared_indicators(a: Report, b: Report) -> set[str]:
    return {i.value for i in a.indicators} & {i.value for i in b.indicators}


def suggest_links(new_report: Report, candidates: list[Report]) -> list[tuple]:
    texts = [new_report.message_text] + [r.message_text for r in candidates]
    tfidf = TfidfVectorizer(stop_words="english").fit_transform(texts)
    text_scores = cosine_similarity(tfidf[0], tfidf[1:])[0]

    suggestions = []
    for report, text_score in zip(candidates, text_scores):
        shared = shared_indicators(new_report, report)  # same phone, link or IBAN
        confidence = min(1.0, 0.4 * len(shared) + 0.6 * text_score)
        if confidence >= 0.5:
            suggestions.append((report, round(confidence, 2), shared))

    # suggestions are only saved after an employee approves them
    return sorted(suggestions, key=lambda s: s[1], reverse=True)