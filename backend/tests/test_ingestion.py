from app.services.ingestion import read_upload


def test_reads_csv_and_rejects_empty_or_uninformative_rows():
    content = (
        b"Complaint ID,Crime Additional Information,Suspect Details\n"
        b"A-100,Call came from scam@oksbi,,\n"
        b"A-101,,,\n"
    )

    rows, rejected = read_upload("complaints.csv", content)

    assert len(rows) == 1
    assert rows[0]["Complaint ID"] == "A-100"
    assert len(rejected) == 1
