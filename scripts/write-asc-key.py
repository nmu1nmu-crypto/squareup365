"""Writes the App Store Connect key from $ASC_KEY_P8 to $ASC_KEY_PATH.

Pasting a .p8 into a GitHub secret often loses its line breaks or its BEGIN and END lines, or doubles
them, and some guides store it base64-encoded. All of those are repaired here. Never prints any part of the key.
"""
import base64, binascii, os, re, subprocess, sys

raw = os.environ["ASC_KEY_P8"].strip().strip("\"'").replace("\\n", "\n")


def body_of(text):
    text = re.sub(r"[-–—]*\s*(BEGIN|END)\s+([A-Z]+\s+)?PRIVATE\s+KEY\s*[-–—]*", "", text)
    return re.sub(r"\s+", "", text)


body = body_of(raw)
try:
    inner = base64.b64decode(body, validate=True)
    if b"PRIVATE KEY" in inner:
        body = body_of(inner.decode())
        inner = base64.b64decode(body, validate=True)
except (binascii.Error, UnicodeDecodeError):
    sys.exit(f"::error::ASC_KEY_P8 is not a .p8 key: it has characters a key never has ({len(raw)} characters long). Paste the whole text of the AuthKey_XXXXXXXXXX.p8 file.")

path = os.environ["ASC_KEY_PATH"]
with open(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
    f.write("-----BEGIN PRIVATE KEY-----\n" + "\n".join(re.findall(".{1,64}", body)) + "\n-----END PRIVATE KEY-----\n")
if subprocess.run(["openssl", "pkey", "-in", path, "-noout"], capture_output=True).returncode:
    os.remove(path)
    sys.exit(f"::error::ASC_KEY_P8 is not a complete .p8 key ({len(raw)} characters long, a full one is about 257). Paste the whole text of the AuthKey_XXXXXXXXXX.p8 file.")
