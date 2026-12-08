"""Build a signed Google Play Android App Bundle (.aab) to the repository root.

Automatically reads keystore credentials from root `keystore.properties` (and its
referenced `.keystore`/`.jks` file). If no root keystore exists yet, generates a
high-security 4096-bit RSA PKCS12 keystore with cryptographically random values.
"""

from __future__ import annotations

import argparse
import base64
import ctypes
import ctypes.wintypes
import json
import os
import re
import secrets
import shutil
import string
import subprocess
import sys
from pathlib import Path

from cryptography.fernet import Fernet

ROOT_DIR = Path(__file__).resolve().parent
SRC_DIR = ROOT_DIR / "src"
ANDROID_DIR = SRC_DIR / "android"
BUILD_GRADLE_PATH = ANDROID_DIR / "app" / "build.gradle"
KEYSTORE_PROPS_PATH = ROOT_DIR / "keystore.properties"
KEYSTORE_ENC_PATH = ROOT_DIR / "keystore.dpapi"
DEFAULT_KEYSTORE_NAME = "revel-upload.keystore"
OUTPUT_AAB_PATH = ROOT_DIR / "revel-screen-recorder.aab"
BUILT_AAB_PATH = ANDROID_DIR / "app" / "build" / "outputs" / "bundle" / "release" / "app-release.aab"

_PASSWORD_ALPHABET = string.ascii_letters + string.digits + "!@#%^&*-_=+"


def _random_password(length: int = 32) -> str:
    return "".join(secrets.choice(_PASSWORD_ALPHABET) for _ in range(length))


def _resolve_android_home() -> str:
    android_home = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    if android_home and Path(android_home).is_dir():
        return android_home
    if os.name == "nt":
        local_app_data = os.environ.get("LOCALAPPDATA", "")
        candidate = Path(local_app_data) / "Android" / "Sdk"
        if candidate.is_dir():
            return str(candidate)
    raise RuntimeError("ANDROID_HOME is not set and Android SDK was not found.")


def _find_tool(name: str) -> str:
    found = shutil.which(name)
    if found:
        return found
    java_home = os.environ.get("JAVA_HOME")
    if java_home:
        ext = ".exe" if os.name == "nt" else ""
        candidate = Path(java_home) / "bin" / f"{name}{ext}"
        if candidate.is_file():
            return str(candidate)
    raise RuntimeError(f"Required tool '{name}' not found on PATH or in JAVA_HOME.")


class _DataBlob(ctypes.Structure):
    _fields_ = [
        ("cbData", ctypes.wintypes.DWORD),
        ("pbData", ctypes.POINTER(ctypes.c_ubyte)),
    ]


def _dpapi_protect(raw: bytes) -> bytes:
    """Encrypt bytes using Windows DPAPI (bound to current user)."""
    if os.name != "nt":
        return base64.b64encode(raw)
    crypt32 = ctypes.windll.crypt32
    kernel32 = ctypes.windll.kernel32
    in_buf = (ctypes.c_ubyte * len(raw)).from_buffer_copy(raw)
    blob_in = _DataBlob(len(raw), in_buf)
    blob_out = _DataBlob()
    if not crypt32.CryptProtectData(
        ctypes.byref(blob_in), None, None, None, None, 0, ctypes.byref(blob_out)
    ):
        raise RuntimeError("DPAPI CryptProtectData failed.")
    try:
        return bytes(ctypes.string_at(blob_out.pbData, blob_out.cbData))
    finally:
        kernel32.LocalFree(blob_out.pbData)


def _dpapi_unprotect(enc: bytes) -> bytes:
    """Decrypt bytes encrypted with Windows DPAPI."""
    if os.name != "nt":
        return base64.b64decode(enc)
    crypt32 = ctypes.windll.crypt32
    kernel32 = ctypes.windll.kernel32
    in_buf = (ctypes.c_ubyte * len(enc)).from_buffer_copy(enc)
    blob_in = _DataBlob(len(enc), in_buf)
    blob_out = _DataBlob()
    if not crypt32.CryptUnprotectData(
        ctypes.byref(blob_in), None, None, None, None, 0, ctypes.byref(blob_out)
    ):
        raise RuntimeError("DPAPI CryptUnprotectData failed.")
    try:
        return bytes(ctypes.string_at(blob_out.pbData, blob_out.cbData))
    finally:
        kernel32.LocalFree(blob_out.pbData)


def generate_keystore(force: bool = False) -> dict[str, str]:
    """Generate a 4096-bit RSA keystore and encrypted credentials in root."""
    keystore_path = ROOT_DIR / DEFAULT_KEYSTORE_NAME
    if (keystore_path.exists() or KEYSTORE_PROPS_PATH.exists() or KEYSTORE_ENC_PATH.exists()) and not force:
        raise FileExistsError(
            "Keystore or credentials already exist in root. "
            "Pass --regenerate-keystore to overwrite."
        )

    if force:
        keystore_path.unlink(missing_ok=True)
        KEYSTORE_PROPS_PATH.unlink(missing_ok=True)
        KEYSTORE_ENC_PATH.unlink(missing_ok=True)

    store_password = _random_password(32)
    key_password = store_password  # PKCS12 requires identical store and key passwords
    key_alias = f"revel-{secrets.token_hex(6)}"
    org_id = secrets.token_hex(4)
    dname = f"CN=revel-{org_id}, OU=Mobile, O=Revel-{org_id}, L=Unknown, ST=Unknown, C=US"

    keytool = _find_tool("keytool")
    cmd = [
        keytool,
        "-genkeypair",
        "-v",
        "-storetype",
        "PKCS12",
        "-keystore",
        str(keystore_path),
        "-alias",
        key_alias,
        "-keyalg",
        "RSA",
        "-keysize",
        "4096",
        "-sigalg",
        "SHA256withRSA",
        "-validity",
        "10000",
        "-storepass",
        store_password,
        "-keypass",
        key_password,
        "-dname",
        dname,
    ]
    print(f"Generating 4096-bit RSA keystore: {keystore_path.name}")
    subprocess.run(cmd, check=True)

    payload = json.dumps(
        {
            "storeFile": keystore_path.name,
            "storePassword": store_password,
            "keyAlias": key_alias,
            "keyPassword": key_password,
        }
    ).encode("utf-8")
    enc_key = Fernet.generate_key()
    token = Fernet(enc_key).encrypt(payload)
    wrapped = json.dumps(
        {
            "k": base64.b64encode(_dpapi_protect(enc_key)).decode("ascii"),
            "d": token.decode("ascii"),
        }
    ).encode("utf-8")
    KEYSTORE_ENC_PATH.write_bytes(wrapped)
    print(f"Saved encrypted keystore credentials to: {KEYSTORE_ENC_PATH.name}")

    return {
        "storeFile": str(keystore_path),
        "storePassword": store_password,
        "keyAlias": key_alias,
        "keyPassword": key_password,
    }


def load_or_create_keystore() -> dict[str, str]:
    """Load root `keystore.dpapi` / `keystore.properties`, or create them if missing."""
    if KEYSTORE_ENC_PATH.exists():
        raw_bytes = KEYSTORE_ENC_PATH.read_bytes()
        try:
            wrapped = json.loads(raw_bytes.decode("utf-8"))
            enc_key = _dpapi_unprotect(base64.b64decode(wrapped["k"]))
            props = json.loads(Fernet(enc_key).decrypt(wrapped["d"].encode("ascii")).decode("utf-8"))
        except Exception:
            props = json.loads(_dpapi_unprotect(raw_bytes).decode("utf-8"))
    elif KEYSTORE_PROPS_PATH.exists():
        props = {}
        for raw_line in KEYSTORE_PROPS_PATH.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            props[k.strip()] = v.strip()
    else:
        existing_keystores = list(ROOT_DIR.glob("*.keystore")) + list(ROOT_DIR.glob("*.jks"))
        if existing_keystores:
            raise FileNotFoundError(
                f"Found keystore ({existing_keystores[0].name}) in root without keystore.dpapi or keystore.properties."
            )
        return generate_keystore()

    required = ("storeFile", "storePassword", "keyAlias", "keyPassword")
    missing = [k for k in required if not props.get(k)]
    if missing:
        raise ValueError(f"keystore.properties is missing required keys: {', '.join(missing)}")

    store_file = Path(props["storeFile"])
    if not store_file.is_absolute():
        store_file = (ROOT_DIR / store_file).resolve()
    if not store_file.is_file():
        raise FileNotFoundError(f"Keystore file not found: {store_file}")

    props["storeFile"] = str(store_file)
    return props


def ensure_android_project(env: dict[str, str]) -> None:
    """Ensure `src/android` exists and `build.gradle` supports release signing properties."""
    if not ANDROID_DIR.is_dir():
        npx = "npx.cmd" if os.name == "nt" else "npx"
        print("Android native directory missing; running Expo prebuild...")
        subprocess.run(
            [npx, "expo", "prebuild", "--platform", "android", "--no-install"],
            cwd=SRC_DIR,
            env=env,
            check=True,
        )

    gradle_text = BUILD_GRADLE_PATH.read_text(encoding="utf-8")
    if "RELEASE_STORE_FILE" in gradle_text:
        return

    print("Patching src/android/app/build.gradle for release keystore signing...")
    signing_pattern = re.compile(
        r"(signingConfigs\s*\{\s*debug\s*\{[^}]*\}\s*\})",
        re.MULTILINE,
    )
    release_signing_block = (
        "signingConfigs {\n"
        "        debug {\n"
        "            storeFile file('debug.keystore')\n"
        "            storePassword 'android'\n"
        "            keyAlias 'androiddebugkey'\n"
        "            keyPassword 'android'\n"
        "        }\n"
        "        release {\n"
        "            if (project.hasProperty('RELEASE_STORE_FILE')) {\n"
        "                storeFile file(RELEASE_STORE_FILE)\n"
        "                storePassword RELEASE_STORE_PASSWORD\n"
        "                keyAlias RELEASE_KEY_ALIAS\n"
        "                keyPassword RELEASE_KEY_PASSWORD\n"
        "            }\n"
        "        }\n"
        "    }"
    )
    updated, count = signing_pattern.subn(release_signing_block, gradle_text, count=1)
    if count != 1:
        raise RuntimeError("Could not locate signingConfigs block in build.gradle.")

    updated = updated.replace(
        "release {\n            // Caution! In production, you need to generate your own keystore file.\n"
        "            // see https://reactnative.dev/docs/signed-apk-android.\n"
        "            signingConfig signingConfigs.debug",
        "release {\n"
        "            signingConfig project.hasProperty('RELEASE_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
        1,
    )
    if "com.google.android.play:app-update" not in updated:
        updated = updated.replace(
            'implementation("com.facebook.react:react-android")',
            'implementation("com.facebook.react:react-android")\n    implementation("com.google.android.play:app-update:2.1.0")',
            1,
        )
    BUILD_GRADLE_PATH.write_text(updated, encoding="utf-8")


def build_aab(signing: dict[str, str], env: dict[str, str]) -> Path:
    """Run Gradle `bundleRelease` with root keystore credentials and copy AAB to root."""
    gradlew = str(ANDROID_DIR / ("gradlew.bat" if os.name == "nt" else "gradlew"))
    gradle_env = env.copy()
    gradle_env["ORG_GRADLE_PROJECT_RELEASE_STORE_FILE"] = signing["storeFile"]
    gradle_env["ORG_GRADLE_PROJECT_RELEASE_STORE_PASSWORD"] = signing["storePassword"]
    gradle_env["ORG_GRADLE_PROJECT_RELEASE_KEY_ALIAS"] = signing["keyAlias"]
    gradle_env["ORG_GRADLE_PROJECT_RELEASE_KEY_PASSWORD"] = signing["keyPassword"]

    gradle_cmd = [gradlew, "bundleRelease"]
    print(f"Building signed AAB using keystore: {Path(signing['storeFile']).name}")
    subprocess.run(gradle_cmd, cwd=ANDROID_DIR, env=gradle_env, check=True)

    if not BUILT_AAB_PATH.is_file():
        raise FileNotFoundError(f"Expected AAB not found at {BUILT_AAB_PATH}")

    shutil.copy2(BUILT_AAB_PATH, OUTPUT_AAB_PATH)

    jarsigner = shutil.which("jarsigner")
    if jarsigner:
        subprocess.run([jarsigner, "-verify", str(OUTPUT_AAB_PATH)], check=True)

    size_mb = OUTPUT_AAB_PATH.stat().st_size / (1024 * 1024)
    print(f"\nAAB ready at: {OUTPUT_AAB_PATH} ({size_mb:.2f} MB)")
    return OUTPUT_AAB_PATH


def main() -> int:
    parser = argparse.ArgumentParser(description="Build signed Google Play AAB to repository root.")
    parser.add_argument(
        "--regenerate-keystore",
        action="store_true",
        help="Overwrite existing root keystore and keystore.properties with new random credentials.",
    )
    args = parser.parse_args()

    env = os.environ.copy()
    env["ANDROID_HOME"] = _resolve_android_home()

    signing = generate_keystore(force=True) if args.regenerate_keystore else load_or_create_keystore()
    ensure_android_project(env)
    build_aab(signing, env)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        raise SystemExit(1)
