"""Checks that the App Store Connect IDs in the environment look right, before Apple rejects them.

Apple answers every wrong ID with the same "credentials are missing or invalid". Never prints a value.
"""
import os, re, sys

key_id, issuer, team = (os.environ[n].strip() for n in ("ASC_KEY_ID", "ASC_ISSUER_ID", "APPLE_TEAM_ID"))
problems = []


def check(name, value, pattern, expected):
    if not re.fullmatch(pattern, value):
        problems.append(f"{name} should be {expected}, but it is {len(value)} characters and has a different shape.")


check("ASC_KEY_ID", key_id, r"[A-Z0-9]{10}", "10 capital letters and digits (the XXXXXXXXXX in AuthKey_XXXXXXXXXX.p8)")
check("ASC_ISSUER_ID", issuer, r"[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}", "36 characters like 12345678-1234-1234-1234-123456789012")
check("APPLE_TEAM_ID", team, r"[A-Z0-9]{10}", "10 capital letters and digits")
if key_id == team:
    problems.append("ASC_KEY_ID and APPLE_TEAM_ID are the same value. They are two different IDs.")
for problem in problems:
    print(f"::error::{problem}")
sys.exit(1 if problems else 0)
