import base64
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
import pydicom
from fastapi.testclient import TestClient
from PIL import Image
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, SecondaryCaptureImageStorage, generate_uid

from backend import main


def png_bytes():
    output = io.BytesIO()
    Image.new("RGB", (64, 64), "gray").save(output, format="PNG")
    return output.getvalue()


def dicom_bytes():
    meta = FileMetaDataset()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian
    meta.MediaStorageSOPClassUID = SecondaryCaptureImageStorage
    meta.MediaStorageSOPInstanceUID = generate_uid()
    ds = FileDataset(None, {}, file_meta=meta, preamble=b"\0" * 128)
    ds.SOPClassUID = meta.MediaStorageSOPClassUID
    ds.SOPInstanceUID = meta.MediaStorageSOPInstanceUID
    ds.Rows = ds.Columns = 16
    ds.SamplesPerPixel = 1
    ds.PhotometricInterpretation = "MONOCHROME2"
    ds.BitsAllocated = ds.BitsStored = 16
    ds.HighBit = 15
    ds.PixelRepresentation = 0
    ds.PixelData = np.arange(256, dtype=np.uint16).tobytes()
    out = io.BytesIO()
    pydicom.dcmwrite(out, ds, enforce_file_format=True)
    return out.getvalue()


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.data_patch = patch.object(main, "DATA_DIR", Path(self.temp.name))
        self.data_patch.start()
        self.addCleanup(self.data_patch.stop)
        self.db_patch = patch.object(main, "DB_PATH", Path(self.temp.name) / "test.sqlite3")
        self.db_patch.start()
        self.addCleanup(self.db_patch.stop)
        self.client = TestClient(main.app)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)

    def upload(self, path, content=None, name="study.png", mime="image/png", **kwargs):
        return self.client.post(path, files={"file": (name, content if content is not None else png_bytes(), mime)}, **kwargs)

    def test_health(self):
        self.assertEqual(self.client.get("/api/health").json()["status"], "ok")

    def test_models(self):
        self.assertEqual(len(self.client.get("/api/models").json()["models"]), 3)

    def test_page(self):
        self.assertIn("Sehat Saathi", self.client.get("/").text)

    def test_assets(self):
        for path in ("/app.js", "/language.js", "/styles.css", "/overrides.css", "/workspace.css"):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 200)

    def test_samples(self):
        for kind in ("chest", "brain"):
            with self.subTest(kind=kind):
                self.assertEqual(self.client.get("/api/samples/" + kind).status_code, 200)
        self.assertEqual(self.client.get("/api/samples/unknown").status_code, 404)

    def test_preview_png(self):
        r = self.upload("/api/image/preview")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(Image.open(io.BytesIO(r.content)).size, (64, 64))

    def test_preview_dicom(self):
        r = self.upload("/api/image/preview", dicom_bytes(), "study.dcm", "application/dicom")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(Image.open(io.BytesIO(r.content)).size, (16, 16))

    def test_invalid_image(self):
        self.assertEqual(self.upload("/api/image/preview", b"bad").status_code, 422)

    def test_unsupported_format(self):
        self.assertEqual(self.upload("/api/image/preview", b"abc", "a.txt", "text/plain").status_code, 415)

    def test_size_limit(self):
        self.assertEqual(self.upload("/api/image/preview", b"x" * (main.MAX_BYTES + 1)).status_code, 413)

    def test_unknown_model(self):
        self.assertEqual(self.upload("/api/analyze?model=unknown").status_code, 422)

    def test_confirmation_required(self):
        self.assertEqual(self.upload("/api/analyze?model=pneumonia").status_code, 422)

    def test_rejected_screen(self):
        async def rejected(*args):
            return {"accepted": False, "closest_type": "brain MRI", "needs_review": False}
        with patch.object(main, "check_study_type", rejected):
            r = self.upload("/api/analyze?model=pneumonia", data={"confirmed_type": "true"})
            self.assertEqual(r.status_code, 422)
        self.assertEqual(self.client.get("/api/history").json()["analyses"], [])

    def test_analysis_history_chat(self):
        async def accepted(*args):
            return {"accepted": True, "closest_type": "chest X-ray"}
        result = {"prediction": "Normal", "confidence": 0.8, "probabilities": {"Normal": 0.8, "Pneumonia": 0.2},
                  "gradcam_base64": base64.b64encode(bytes(224 * 224)).decode(), "processing_ms": 10, "device": "cpu"}
        with patch.object(main, "check_study_type", accepted), patch.object(main, "_run_inference", return_value=result):
            r = self.upload("/api/analyze?model=pneumonia", data={"confirmed_type": "true"})
        self.assertEqual(r.status_code, 200)
        record = r.json()
        self.assertIn("gradcam_base64", record)
        history = self.client.get("/api/history").json()["analyses"]
        self.assertEqual(history[0]["id"], record["id"])
        self.assertNotIn("gradcam_base64", history[0])
        chat = self.client.post("/api/chat", json={"analysis_id": record["id"], "message": "Explain the report", "use_ai": False})
        self.assertEqual(chat.status_code, 200)
        self.assertIn("not a diagnosis", chat.json()["answer"])
        self.assertEqual(self.client.delete("/api/history").json()["deleted"], 1)
        self.assertEqual(self.client.post("/api/chat", json={"analysis_id": record["id"], "message": "Hello"}).status_code, 404)

    def test_invalid_chat(self):
        self.assertEqual(self.client.post("/api/chat", json={"analysis_id": "missing", "message": ""}).status_code, 422)

    def test_transcription_language(self):
        self.assertEqual(self.upload("/api/speech/transcribe", b"audio", "a.webm", "audio/webm",
                                     data={"language": "invalid"}).status_code, 422)

    def test_language_explanations(self):
        for language in ("en", "hi", "es", "fr", "bn"):
            with self.subTest(language=language):
                request = main.ChatRequest(analysis_id="test", message="Explain the report", language=language)
                item = {"result": {"prediction": "Normal", "confidence": 0.8}}
                self.assertTrue(main._local_explanation(item, request))

    def test_dicom_invalid(self):
        self.assertEqual(self.upload("/api/image/preview", b"invalid", "bad.dcm", "application/dicom").status_code, 422)

    def test_dicom_monochrome_preview(self):
        r = self.upload("/api/image/preview", dicom_bytes(), "study.dcm", "application/dicom")
        self.assertEqual(Image.open(io.BytesIO(r.content)).mode, "RGB")

    def test_screen_response(self):
        async def accepted(*args):
            return {"accepted": True, "closest_type": "brain MRI"}
        with patch.object(main, "check_study_type", accepted):
            r = self.upload("/api/screen?model=brain_tumor")
        self.assertEqual(r.json()["expected_type"], "brain MRI")

    def test_chat_missing_record(self):
        r = self.client.post("/api/chat", json={"analysis_id": "missing", "message": "Explain"})
        self.assertEqual(r.status_code, 404)

    def test_chat_invalid_language(self):
        r = self.client.post("/api/chat", json={"analysis_id": "missing", "message": "Explain", "language": "xx"})
        self.assertEqual(r.status_code, 422)

    def test_speech_empty(self):
        self.assertEqual(self.upload("/api/speech/transcribe", b"", "a.webm", "audio/webm").status_code, 413)

    def test_hindi_speech_missing_model(self):
        with patch.object(main, "DATA_DIR", Path(self.temp.name)):
            r = self.client.post("/api/speech/hindi", json={"text": "नमस्ते"})
        self.assertEqual(r.status_code, 503)

    def test_hindi_speech_empty(self):
        self.assertEqual(self.client.post("/api/speech/hindi", json={"text": ""}).status_code, 422)

    def test_stream_missing_record(self):
        r = self.client.post("/api/chat/stream", json={"analysis_id": "missing", "message": "Explain"})
        self.assertEqual(r.status_code, 404)

    def test_unknown_screen_model(self):
        self.assertEqual(self.upload("/api/screen?model=unknown").status_code, 422)


if __name__ == "__main__":
    unittest.main()
