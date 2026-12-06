#!/usr/bin/env python3
"""Uji coba SR-02: pencarian literatur terprogram OpenAlex lewat pyalex.

Dijalankan dari venv terisolasi ~/workspace/tools/openalex-venv.
Kredensial tidak pernah dibaca nilainya: skrip mengambil surrogate
hsurr: dari dynamic_credentials untuk koneksi custom.openalex dan
menaruhnya di pyalex config.api_key; Muse menukar surrogate dengan
kunci asli hanya pada egress yang disetujui ke api.openalex.org.
Surrogate tidak pernah dicetak atau disimpan.

Keluaran: ringkasan JSON terukur (waktu, kelengkapan metadata,
status laju) ke UJI_SR02_openalex_hasil.json di folder yang sama.
"""

import json
import sys
import time
import traceback

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import dynamic_credential_entry  # noqa: E402

from pyalex import Works, config  # noqa: E402
import pyalex.api as _pyalex_api  # noqa: E402

# --- Transport shim (trial-only, documented) -------------------------
# pyalex 0.21 sends the API key as an Authorization: Bearer header
# (pyalex/api.py, OpenAlexAuth). The registered custom.openalex
# credential placement is the api_key query parameter, and the Muse
# surrogate swap only replaces the surrogate at the registered
# placement, so pyalex's Bearer header carried the raw surrogate and
# OpenAlex rejected every call ("Invalid or missing API key").
# Proof the key itself works: requests with the surrogate in the
# api_key query parameter returned HTTP 200.
# This shim rewrites OpenAlexAuth to append the key to the URL query
# instead of the header. It patches a library internal, which is one
# of the findings weighed in the SR-02 verdict.
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit  # noqa: E402


def _query_param_auth(self, r):
    if self.config.api_key:
        parts = urlsplit(r.url)
        q = parse_qsl(parts.query, keep_blank_values=True)
        q.append(("api_key", self.config.api_key))
        r.url = urlunsplit(parts._replace(query=urlencode(q)))
    if self.config.user_agent:
        r.headers["User-Agent"] = self.config.user_agent
    return r


_pyalex_api.OpenAlexAuth.__call__ = _query_param_auth

OUT = "/home/hatch/workspace/garmin_base_graph/docs/research/UJI_SR02_openalex_hasil.json"

QUERIES = {
    "Q1_verifikasi_P04": (
        "Sleep regularity is a stronger predictor of mortality risk "
        "than sleep duration"
    ),
    "Q2_konformal_statistik": "conformal prediction anomaly detection time series",
    "Q3_matrix_profile_ML": "matrix profile time series anomaly detection",
}
P04_DOI = "10.1093/sleep/zsad253"


def completeness(works):
    n = len(works)
    if n == 0:
        return {"n": 0}
    def frac(pred):
        return round(sum(1 for w in works if pred(w)) / n, 2)
    return {
        "n": n,
        "doi_present": frac(lambda w: bool(w.get("doi"))),
        "abstract_present": frac(lambda w: bool(w.get("abstract_inverted_index"))),
        "cited_by_present": frac(lambda w: w.get("cited_by_count") is not None),
        "year_present": frac(lambda w: bool(w.get("publication_year"))),
        "authors_present": frac(lambda w: bool(w.get("authorships"))),
    }


def slim(w):
    return {
        "title": w.get("title"),
        "doi": w.get("doi"),
        "year": w.get("publication_year"),
        "cited_by_count": w.get("cited_by_count"),
    }


def sanitize(text):
    # requests exception messages embed the full request URL, including
    # the api_key query value (here the surrogate). Never persist it.
    import re

    return re.sub(r"api_key=[^&\s\"']+", "api_key=<redacted>", text)


def timed(fn):
    t0 = time.perf_counter()
    try:
        res = fn()
        return res, round(time.perf_counter() - t0, 3), None
    except Exception as e:  # noqa: BLE001
        status = getattr(getattr(e, "response", None), "status_code", None)
        return None, round(time.perf_counter() - t0, 3), {
            "type": type(e).__name__,
            "status": status,
            "detail": sanitize(str(e))[:300],
        }


def main():
    report = {"trial": "SR-02 pyalex", "pyalex_config": {}}

    entry = dynamic_credential_entry("custom.openalex")
    placement = entry.get("placement")
    report["credential"] = {
        "surrogate_received": str(entry.get("surrogate", "")).startswith("hsurr:"),
        "placement": placement,
    }
    # AlexConfig is a dict: item assignment is required. Attribute
    # assignment (config.api_key = ...) silently does nothing and every
    # call then fails with "Invalid or missing API key" (first attempt).
    config["api_key"] = entry["surrogate"]
    report["pyalex_config"] = {
        "api_key_set_from_surrogate": bool(config["api_key"]),
        "attempt_history": [
            "attempt 1: attribute-style config (config.api_key = ...) "
            "silently ignored because AlexConfig is a dict; all calls "
            "rejected as missing API key",
            "attempt 2: item assignment config['api_key'] set the key, "
            "but pyalex 0.21 sends it as a Bearer header while the "
            "registered placement is the api_key query parameter, so "
            "the surrogate was never swapped; all calls still rejected",
            "attempt 3: documented transport shim moves the key into "
            "the URL query (see header of this script)",
        ],
    }

    searches = {}
    for key, q in QUERIES.items():
        def run(q=q):
            try:
                results, meta = Works().search(q).get(return_meta=True)
                return results, meta
            except TypeError:
                return Works().search(q).get(), {}
        (res, elapsed, err) = timed(run)
        item = {"query": q, "elapsed_s": elapsed, "error": err}
        if res is not None:
            results, meta = res
            item["total_count"] = (meta or {}).get("count")
            item["completeness_top10"] = completeness(results[:10])
            item["top5"] = [slim(w) for w in results[:5]]
            if key == "Q1_verifikasi_P04":
                rank = next(
                    (i + 1 for i, w in enumerate(results)
                     if (w.get("doi") or "").endswith(P04_DOI)),
                    None,
                )
                item["p04_rank_in_first_page"] = rank
        searches[key] = item
    report["searches"] = searches

    (res, elapsed, err) = timed(lambda: Works()[P04_DOI])
    report["doi_fetch"] = {
        "elapsed_s": elapsed,
        "error": err,
        "work": slim(res) if res else None,
        "abstract_present": bool(res and res.get("abstract_inverted_index")),
    }

    (res, elapsed, err) = timed(lambda: Works()["10.0000/does-not-exist-xyz"])
    report["missing_doi"] = {"elapsed_s": elapsed, "error": err, "returned": bool(res)}

    probe = []
    for i in range(12):
        (res, elapsed, err) = timed(
            lambda: Works().search("heart rate variability").get(per_page=1)
        )
        probe.append({"i": i + 1, "elapsed_s": elapsed, "error": err,
                      "ok": res is not None})
    report["rate_probe_12_rapid"] = probe

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print(json.dumps({
        "credential": report["credential"],
        "search_elapsed": {k: v["elapsed_s"] for k, v in searches.items()},
        "search_counts": {k: v.get("total_count") for k, v in searches.items()},
        "p04_rank": searches["Q1_verifikasi_P04"].get("p04_rank_in_first_page"),
        "doi_fetch_error": report["doi_fetch"]["error"],
        "missing_doi_error": report["missing_doi"]["error"],
        "rate_probe_ok": sum(1 for p in probe if p["ok"]),
        "rate_probe_errors": [p["error"] for p in probe if p["error"]],
    }, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.exit(1)
