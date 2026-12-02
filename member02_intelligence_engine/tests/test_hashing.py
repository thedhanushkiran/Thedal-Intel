import hashlib

from intelligence.evidence.hashing import sha256_bytes, sha256_file


def test_sha256_bytes_matches_standard_library():
    payload = b"TN Cyber Crime Hackathon"
    assert sha256_bytes(payload) == hashlib.sha256(payload).hexdigest()


def test_sha256_file(tmp_path):
    path = tmp_path / "evidence.bin"
    path.write_bytes(b"evidence sample")
    assert sha256_file(path) == hashlib.sha256(b"evidence sample").hexdigest()


def test_sha256_file_rejects_invalid_chunk_size(tmp_path):
    path = tmp_path / "evidence.bin"
    path.write_bytes(b"x")
    try:
        sha256_file(path, chunk_size=0)
    except ValueError as exc:
        assert "chunk_size" in str(exc)
    else:
        raise AssertionError("Expected ValueError")
