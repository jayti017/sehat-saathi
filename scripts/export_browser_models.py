"""Export local research checkpoints with final feature maps for browser CAM."""
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import torch
from backend.main import MODEL_SPECS, _load_checkpoint


class BrowserResNet(torch.nn.Module):
    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, x):
        m = self.model
        x = m.maxpool(m.relu(m.bn1(m.conv1(x))))
        x = m.layer4(m.layer3(m.layer2(m.layer1(x))))
        return m.fc(m.avgpool(x).flatten(1)), x


def main():
    target = ROOT / 'demo' / 'models'
    target.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for key, spec in MODEL_SPECS.items():
        model = _load_checkpoint(key).cpu().eval()
        wrapper = BrowserResNet(model).eval()
        path = target / f'{key}.onnx'
        with torch.no_grad():
            torch.onnx.export(wrapper, torch.zeros(1, 3, 224, 224), str(path),
                              input_names=['image'], output_names=['logits', 'features'],
                              opset_version=17, dynamo=False)
        manifest[key] = {'file': f'/models/{key}.onnx', 'classes': spec['classes'],
                         'label': spec['label'], 'modality': spec['modality'],
                         'weights': model.fc.weight.detach().cpu().tolist()}
        print(f'Exported {path.name} ({path.stat().st_size / 1024**2:.1f} MiB)', flush=True)
    (target / 'manifest.json').write_text(json.dumps(manifest, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    main()
