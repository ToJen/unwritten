"""Merge Adaption's LoRA adapter into Qwen/Qwen3.5-4B by hand.

The adapter targets the multimodal checkpoint's names (model.language_model.layers.*). Loading the base through
AutoModelForCausalLM gives text-only names (model.layers.*), so PEFT silently applies nothing. Here we patch the
original safetensors shards directly: W += (lora_alpha / r) * B @ A.
Usage: python training/manual_merge.py <adapter_dir> <out_dir>
"""
import glob, json, os, shutil, sys
import torch
from safetensors import safe_open
from safetensors.torch import save_file
from huggingface_hub import snapshot_download

adapter_dir, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
cfg = json.load(open(os.path.join(adapter_dir, "adapter_config.json")))
scale = cfg["lora_alpha"] / (cfg["r"] ** 0.5 if cfg.get("use_rslora") else cfg["r"])
lora = {}
with safe_open(os.path.join(adapter_dir, "adapter_model.safetensors"), "pt") as f:
    for k in f.keys():
        # base_model.model.<module path>.lora_A.weight -> <module path>.weight
        mod, ab = k.replace("base_model.model.", "", 1).rsplit(".lora_", 1)
        lora.setdefault(mod + ".weight", {})[ab[0]] = f.get_tensor(k)
base = snapshot_download("Qwen/Qwen3.5-4B")
applied = 0
for shard in sorted(glob.glob(os.path.join(base, "*.safetensors"))):
    tensors = {}
    with safe_open(shard, "pt") as f:
        for k in f.keys():
            t = f.get_tensor(k)
            if k in lora:
                A, B = lora[k]["A"].float(), lora[k]["B"].float()
                t = (t.float() + scale * (B @ A)).to(t.dtype)
                applied += 1
            tensors[k] = t
    save_file(tensors, os.path.join(out, os.path.basename(shard)), metadata={"format": "pt"})
    print("wrote", os.path.basename(shard), flush=True)
for name in os.listdir(base):
    if not name.endswith(".safetensors"):
        shutil.copy(os.path.join(base, name), os.path.join(out, name))
shutil.copy(os.path.join(adapter_dir, "chat_template.jinja"), os.path.join(out, "chat_template.jinja"))
print(f"applied {applied}/{len(lora)} LoRA deltas (scale {scale})")
if applied != len(lora):
    sys.exit("Not every LoRA module matched a base weight")
