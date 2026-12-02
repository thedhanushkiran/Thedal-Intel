from app.services.extraction import extract_indicators


def test_extracts_core_indicators_and_normalises_phone():
    text = (
        "Victim paid fraud.example/shop using 9876543210. "
        "UPI fraud@oksbi and email help@example.com. "
        "Telegram https://t.me/fraudchannel and BTC 1BoatSLRHtKNngkdXEeobR76b53LETtpyT"
    )

    indicators = extract_indicators(text, "crime_additional_information", 2)
    kinds = {item.kind: item.normalized_value for item in indicators}

    assert kinds["domain"] == "fraud.example"
    assert kinds["email"] == "help@example.com"
    assert kinds["phone"] == "919876543210"
    assert kinds["upi"] == "fraud@oksbi"
    assert "cryptocurrency_address" in kinds
