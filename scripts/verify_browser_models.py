"""Compare exported ONNX logits and CAM against the original PyTorch models."""
from pathlib import Path
import json
import sys
import numpy as np
import onnxruntime as ort
import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.main import MODEL_SPECS, _load_checkpoint

torch.set_num_threads(2)
manifest = json.loads((ROOT / 'demo/models/manifest.json').read_text())
for key in MODEL_SPECS:
    model = _load_checkpoint(key).cpu().eval()
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    session = ort.InferenceSession(str(ROOT / f'demo/models/{key}.onnx'), options, providers=['CPUExecutionProvider'])
    for seed in range(2):
        x = torch.randn(1, 3, 224, 224, generator=torch.Generator().manual_seed(seed))
        with torch.no_grad():
            features = model.layer4(model.layer3(model.layer2(model.layer1(model.maxpool(model.relu(model.bn1(model.conv1(x))))))))
            logits = model.fc(model.avgpool(features).flatten(1))
        out_logits, out_features = session.run(None, {'image': x.numpy()})
        np.testing.assert_allclose(out_logits, logits.numpy(), rtol=2e-4, atol=2e-4)
        # CPU convolution kernels can differ slightly, especially on synthetic noise.
        feature_error = np.linalg.norm(out_features - features.numpy()) / max(np.linalg.norm(features.numpy()), 1e-8)
        assert feature_error < 5e-4, feature_error
        target = int(out_logits[0].argmax())
        weights = np.asarray(manifest[key]['weights'][target], dtype=np.float32)
        cam = np.maximum(0, (out_features[0] * weights[:, None, None]).sum(axis=0))
        expected = np.maximum(0, (features[0].numpy() * model.fc.weight[target].detach().numpy()[:, None, None]).sum(axis=0))
        cam_error = np.linalg.norm(cam - expected) / max(np.linalg.norm(expected), 1e-8)
        assert cam_error < 1e-3, cam_error
    print(f'{key}: logits, features and class activation maps agree')
