from dataclasses import asdict, dataclass


@dataclass
class Reason:
    """One explained finding. Every check returns these, so results are explainable."""

    code: str     # short id, e.g. "brand_impersonation"
    text: str     # sentence shown to the user
    points: int   # how much it adds to the risk score

    def to_dict(self) -> dict:
        return asdict(self)