#!/usr/bin/env python3
import base64
import gzip
import os
import subprocess
import sys

def clean_raw_patch(raw_bytes: bytes) -> bytes:
    # Replace non-breaking spaces (\u00a0 / \xc2\xa0) with regular ASCII space (0x20)
    data = raw_bytes.replace(b'\xc2\xa0', b' ')
    
    # Fix possible stripped asterisks in JSDoc comment removals (- Điểm truy cập -> - * Điểm truy cập)
    lines = data.splitlines(keepends=True)
    fixed_lines = []
    for line in lines:
        if line.startswith(b'- ') and not line.startswith(b'- * ') and not line.startswith(b'--- ') and not line.startswith(b'- {'):
            # Check if this might be a JSDoc line inside a block
            # Kept safe for general diffs
            fixed_lines.append(line)
        else:
            fixed_lines.append(line)
    
    result = b''.join(fixed_lines)
    if not result.endswith(b'\n'):
        result += b'\n'
    return result

def decode_payload(payload_str: str) -> bytes:
    clean_str = payload_str.strip()
    # 1. Try Base64 (with or without GZip compression)
    try:
        decoded = base64.b64decode(clean_str, validate=True)
        try:
            return gzip.decompress(decoded)
        except Exception:
            return decoded
    except Exception:
        pass
    
    # 2. Treat as raw text diff (from clipboard paste)
    return clean_raw_patch(payload_str.encode('utf-8'))

def strip_stub_binary_diffs(patch_bytes: bytes) -> tuple[bytes, list[str]]:
    """
    Strips diff sections that only say 'Binary files ... differ' without actual binary delta data.
    """
    text = patch_bytes.decode('utf-8', errors='ignore')
    sections = text.split('diff --git ')
    kept_sections = [sections[0]]
    skipped_files: list[str] = []

    for s in sections[1:]:
        lines = s.split('\n')
        is_stub_binary = any('Binary files' in line for line in lines) and not any(
            line.startswith('GIT binary patch') for line in lines
        )
        if is_stub_binary:
            filename = lines[0].split(' ')[-1]
            if filename.startswith('b/'):
                filename = filename[2:]
            skipped_files.append(filename)
        else:
            kept_sections.append('diff --git ' + s)

    return ''.join(kept_sections).encode('utf-8'), skipped_files

def main():
    if len(sys.argv) > 1 and sys.argv[1] in ('-h', '--help'):
        print("Usage: python3 apply_patch.py <path-to-patch-or-base64-file> [or pass payload via stdin]")
        sys.exit(0)

    if len(sys.argv) < 2:
        raw_input = sys.stdin.read()
    else:
        file_path = sys.argv[1]
        with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
            raw_input = f.read()

    patch_bytes = decode_payload(raw_input)
    
    # Check if patch applies directly
    git_env = dict(os.environ, LC_ALL='C')
    check_run = subprocess.run(['git', 'apply', '--check', '-'], input=patch_bytes, capture_output=True, env=git_env)
    skipped_binaries: list[str] = []

    if check_run.returncode != 0:
        cleaned_patch, skipped_binaries = strip_stub_binary_diffs(patch_bytes)
        if skipped_binaries:
            check_clean = subprocess.run(['git', 'apply', '--check', '-'], input=cleaned_patch, capture_output=True, env=git_env)
            if check_clean.returncode == 0:
                patch_bytes = cleaned_patch
            else:
                print(f"ERROR: git apply --check failed even after stripping stub binary diffs:\n{check_clean.stderr.decode('utf-8', errors='ignore')}", file=sys.stderr)
                sys.exit(1)
        else:
            err = check_run.stderr.decode('utf-8', errors='ignore')
            print(f"ERROR: git apply --check failed:\n{err}", file=sys.stderr)
            sys.exit(1)
        
    apply_run = subprocess.run(['git', 'apply', '-'], input=patch_bytes, capture_output=True, env=git_env)
    if apply_run.returncode != 0:
        err = apply_run.stderr.decode('utf-8', errors='ignore')
        print(f"ERROR: git apply failed:\n{err}", file=sys.stderr)
        sys.exit(1)

    print("SUCCESS: Patch applied cleanly!")
    if skipped_binaries:
        print("\n[WARNING] The following binary files were skipped because they lacked binary patch data:")
        for f in skipped_binaries:
            print(f"  - {f}")
        print("Tip: On your work PC, make sure to export with --binary: `git diff --binary HEAD`")

if __name__ == '__main__':
    main()
