"""Download the AutoScientist checkpoint, merge the LoRA adapter into Qwen/Qwen3.5-4B, and convert to 4-bit MLX.

Usage (needs ADAPTION_API_KEY in the environment; run with a venv that has adaption, peft, transformers, torch, mlx-lm):
    python training/fetch_and_merge.py <run_id> <workdir>
"""
import os, sys, tarfile, glob, json, subprocess

run_id, work = sys.argv[1], sys.argv[2]
os.makedirs(work, exist_ok=True)
tgz = os.path.join(work, "best-checkpoint.tgz")
adapter_dir = os.path.join(work, "adapter")
merged_dir = os.path.join(work, "merged")
mlx_dir = os.path.join(work, "mlx-4bit")

if not os.path.exists(tgz):
    from adaption import Adaption
    c = Adaption()
    run = c.autoscientist.get(run_id)
    if not run.download_available:
        sys.exit(f"Run {run_id} not downloadable yet (status={run.status})")
    with c.autoscientist.with_streaming_response.download(run_id) as r:
        r.stream_to_file(tgz)
    print("downloaded", os.path.getsize(tgz), "bytes")

if not os.path.exists(adapter_dir):
    # Adaption's "best-checkpoint.tgz" is actually a Zstandard-compressed tar; let bsdtar/GNU tar detect it.
    os.makedirs(adapter_dir)
    try:
        with tarfile.open(tgz) as t:
            t.extractall(adapter_dir)
    except tarfile.ReadError:
        subprocess.run(["tar", "-xf", tgz, "-C", adapter_dir], check=True)
cfg = glob.glob(os.path.join(adapter_dir, "**", "adapter_config.json"), recursive=True)
if not cfg:
    sys.exit("No adapter_config.json in checkpoint: " + str(os.listdir(adapter_dir)))
adir = os.path.dirname(cfg[0])
print("adapter:", adir, json.load(open(cfg[0])).get("base_model_name_or_path"))

if not os.path.exists(merged_dir):
    # NOTE: PEFT's merge_and_unload onto AutoModelForCausalLM silently applies nothing here, because the adapter
    # targets the multimodal names (model.language_model.layers.*). manual_merge.py patches the base shards directly.
    subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), "manual_merge.py"), adir, merged_dir], check=True)
    print("merged ->", merged_dir)

if not os.path.exists(mlx_dir):
    subprocess.run([sys.executable, "-m", "mlx_lm", "convert", "--hf-path", merged_dir, "--mlx-path", mlx_dir, "-q"], check=True)
    print("mlx ->", mlx_dir)
print("serve with: python -m mlx_lm server --model", mlx_dir, "--port 8080")
