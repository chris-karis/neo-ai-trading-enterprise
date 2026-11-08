from .kronos import (
    Kronos as Neo,
    KronosPredictor as NeoPredictor,
    KronosTokenizer as NeoTokenizer,
    auto_regressive_inference,
    calc_time_stamps,
    sample_from_logits,
    top_k_top_p_filtering,
)

# Backward-compatible aliases
Kronos = Neo
KronosTokenizer = NeoTokenizer
KronosPredictor = NeoPredictor

__all__ = [
    "Neo",
    "NeoTokenizer",
    "NeoPredictor",
    "Kronos",
    "KronosTokenizer",
    "KronosPredictor",
    "auto_regressive_inference",
    "calc_time_stamps",
    "sample_from_logits",
    "top_k_top_p_filtering",
]
