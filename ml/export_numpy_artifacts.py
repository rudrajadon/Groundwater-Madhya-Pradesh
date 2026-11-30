"""
Convert the PyTorch artifacts into one NumPy file the backend can serve from.

The backend runs on Render's free plan (512 MB). Importing PyTorch alone takes
more than the remaining headroom, so the server runs the PGNN-LSTM forward pass
in NumPy (see numpy_inference.py) and never imports torch.

Run this once after every training run (needs torch and scikit-learn):
    cd ml && python export_numpy_artifacts.py
It writes artifacts/pgnn_lstm_numpy.npz next to the existing artifacts.
"""
import json
import os
import pickle
import sys

import numpy as np
import torch

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from inference import PGNN_LSTM  # noqa: E402


def main(artifact_dir: str = os.path.join(HERE, "artifacts")):
    ckpt = torch.load(os.path.join(artifact_dir, "pgnn_lstm_best.pt"),
                      map_location="cpu", weights_only=False)
    model = PGNN_LSTM()
    model.load_state_dict(ckpt["model_state"])
    model.eval()

    with open(os.path.join(artifact_dir, "graph_cache.pkl"), "rb") as f:
        graph = pickle.load(f)
    adj = graph["adj"].float()
    node_feat = graph["node_feat"].float()
    well_to_idx = graph["well_to_idx"]
    wells = sorted(well_to_idx, key=well_to_idx.get)
    assert [well_to_idx[w] for w in wells] == list(range(len(wells)))

    with torch.no_grad():
        g_embed = model.gcn_embed(node_feat, adj)

    with open(os.path.join(artifact_dir, "scalers.pkl"), "rb") as f:
        scalers = pickle.load(f)
    scaler_ids = sorted(scalers)
    sc = [scalers[w] for w in scaler_ids]

    out = {f"w:{k}": v.detach().numpy().astype(np.float32)
           for k, v in model.state_dict().items()}
    out.update({
        "adj": adj.numpy().astype(np.float32),
        "node_feat": node_feat.numpy().astype(np.float32),
        "g_embed": g_embed.numpy().astype(np.float32),
        "well_ids": np.array(wells),
        "scaler_ids": np.array(scaler_ids),
        "scaler_min": np.array([s.min_[0] for s in sc], dtype=np.float64),
        "scaler_scale": np.array([s.scale_[0] for s in sc], dtype=np.float64),
        "scaler_data_min": np.array([s.data_min_[0] for s in sc], dtype=np.float64),
        "scaler_data_range": np.array([s.data_range_[0] for s in sc], dtype=np.float64),
        "meta": np.array(json.dumps({"seq_len": 24, "horizon": 12})),
    })
    path = os.path.join(artifact_dir, "pgnn_lstm_numpy.npz")
    np.savez_compressed(path, **out)
    print(f"Wrote {path} ({os.path.getsize(path) / 1e6:.1f} MB): "
          f"{len(wells)} graph nodes, {len(scaler_ids)} scalers")


if __name__ == "__main__":
    main(*sys.argv[1:])
