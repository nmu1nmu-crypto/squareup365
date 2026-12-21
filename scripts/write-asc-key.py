"""Writes the App Store Connect key from $ASC_KEY_P8 to $ASC_KEY_PATH.

Pasting a .p8 into a GitHub secret can lose its line breaks or its BEGIN and END lines, or pick up
other text, and some guides store it base64-encoded. This finds the key itself: base64 that starts
with MI and states its own length. Never prints any part of the key.
"""
import base64, binascii, os, re, subprocess, sys

raw = os.environ["ASC_KEY_P8"]
path = os.environ["ASC_KEY_PATH"]


def candidates(text):
    text = re.sub(r"\s+", "", text.replace("\\n", "\n").replace("\\r", ""))
    for start in (m.start() for m in re.finditer("MI", text)):
        try:
            head = base64.b64decode(text[start : start + 4], validate=True)
        except binascii.Error:
            continue
        if head[0] == 0x30 and head[1] == 0x81:
            length = -(-(3 + head[2]) // 3) * 4
            yield text[start : start + length].ljust(length, "=")
    # A base64-encoded copy of the whole file starts with "-----".
    wrapped = re.search(r"LS0tLS1CRUdJTi[A-Za-z0-9+/]+", text)
    if wrapped:
        chunk = wrapped[0]
        yield from candidates(base64.b64decode(chunk[: len(chunk) // 4 * 4]).decode(errors="replace"))


for body in candidates(raw):
    with open(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
        f.write("-----BEGIN PRIVATE KEY-----\n" + "\n".join(re.findall(".{1,64}", body)) + "\n-----END PRIVATE KEY-----\n")
    if subprocess.run(["openssl", "pkey", "-in", path, "-noout"], capture_output=True).returncode == 0:
        sys.exit(0)
    os.remove(path)

markers = len(re.findall("PRIVATE KEY", raw))
sys.exit(
    f"::error::ASC_KEY_P8 holds no complete .p8 key. It is {len(raw)} characters on {len(raw.splitlines())} lines, with {markers} "
    "PRIVATE KEY markers. A right one is about 257 characters on 6 lines, with 2 markers. "
    "Paste the whole text of the AuthKey_XXXXXXXXXX.p8 file."
)
