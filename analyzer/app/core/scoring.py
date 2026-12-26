from app.core.reasons import Reason

HIGH_THRESHOLD = 60
MEDIUM_THRESHOLD = 30
MAX_SCORE = 100


def calculate_risk(reasons: list[Reason]) -> tuple[int, str]:
    """Add up the points of all reasons and turn the total into a risk level.
    This follows the risk scoring pseudocode in the thesis (Figure 7)."""
    score = min(sum(reason.points for reason in reasons), MAX_SCORE)

    if score >= HIGH_THRESHOLD:
        level = "high"
    elif score >= MEDIUM_THRESHOLD:
        level = "medium"
    else:
        level = "low"

    return score, level