import io
import unittest

from PIL import Image

from backend.main import ChatRequest, _local_explanation, _chat_instructions


class ResearchExplanationTests(unittest.TestCase):
    def setUp(self):
        self.item = {
            "model_label": "Pneumonia screening",
            "result": {"prediction": "Normal", "confidence": 0.9,
                       "probabilities": {"Normal": 0.9, "Pneumonia": 0.1}},
        }

    def test_explanation_disclaims_diagnosis(self):
        request = ChatRequest(analysis_id="example", message="Explain the report")
        self.assertIn("not a diagnosis", _local_explanation(self.item, request))

    def test_hindi_instruction(self):
        request = ChatRequest(analysis_id="example", message="समझाइए", language="hi")
        self.assertIn("Devanagari", _chat_instructions(self.item, request))

    def test_score_explanation(self):
        request = ChatRequest(analysis_id="example", message="What does the score mean?")
        self.assertIn("does not mean", _local_explanation(self.item, request))


if __name__ == "__main__":
    unittest.main()
