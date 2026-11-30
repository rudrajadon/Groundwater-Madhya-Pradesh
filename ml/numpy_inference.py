"""
PGNN-LSTM inference in pure NumPy, for the FastAPI backend.

Same public API as inference.ForecastModel, but it never imports PyTorch.
Importing torch alone costs a few hundred MB, which does not fit next to the
rest of the app on Render's free 512 MB instance. The network is small
(~240k weights), so NumPy runs the forward pass in a few milliseconds.

Weights come from artifacts/pgnn_lstm_numpy.npz, which
export_numpy_artifacts.py writes from the PyTorch checkpoint.

MC-dropout uncertainty is kept: each sample applies the same dropout masks
that PyTorch applies in train mode (between LSTM layers, on the LSTM output,
on the attention weights, and before fc1).
"""
import os
import threading

import numpy as np

SEQ_LEN = 24
HORIZON = 12
MC_SAMPLES = 5
DROP = 0.2
N_HEADS = 4
GEOLOGIES = ("Basalt", "Granite", "Vindhyan")
_LSTM_FOR = {"Basalt": "lstm_B", "Granite": "lstm_G", "Vindhyan": "lstm_V"}


class MinMaxScalerArrays:
    """The two MinMaxScaler methods the routers use, from stored arrays."""

    __slots__ = ("min_", "scale_", "data_min_", "data_range_")

    def __init__(self, min_, scale_, data_min, data_range):
        self.min_ = np.array([min_])
        self.scale_ = np.array([scale_])
        self.data_min_ = np.array([data_min])
        self.data_range_ = np.array([data_range])

    def transform(self, X):
        return np.asarray(X, dtype=np.float64) * self.scale_ + self.min_

    def inverse_transform(self, X):
        return (np.asarray(X, dtype=np.float64) - self.min_) / self.scale_


def _sigmoid(x):
    return 0.5 * (np.tanh(0.5 * x) + 1.0)


def _elu(x):
    return np.where(x > 0, x, np.expm1(np.minimum(x, 0)))


def _layer_norm(x, w, b, eps=1e-5):
    mu = x.mean(-1, keepdims=True)
    var = x.var(-1, keepdims=True)
    return (x - mu) / np.sqrt(var + eps) * w + b


def _softmax(x):
    x = x - x.max(-1, keepdims=True)
    e = np.exp(x)
    return e / e.sum(-1, keepdims=True)


class ForecastModel:
    def __init__(self, artifact_dir: str):
        self._lock = threading.Lock()
        path = os.path.join(artifact_dir, "pgnn_lstm_numpy.npz")
        with np.load(path, allow_pickle=False) as z:
            self._w = {k[2:]: z[k] for k in z.files if k.startswith("w:")}
            self._adj = z["adj"]
            self._node_feat = z["node_feat"]
            self._g_embed = z["g_embed"]
            wells = [str(w) for w in z["well_ids"]]
            self._scalers = {
                str(wid): MinMaxScalerArrays(*vals)
                for wid, *vals in zip(z["scaler_ids"], z["scaler_min"],
                                      z["scaler_scale"], z["scaler_data_min"],
                                      z["scaler_data_range"])
            }
        self._well_to_idx = {w: i for i, w in enumerate(wells)}
        self.well_list = wells
        self.global_scaler = None
        self.meta = {"seq_len": SEQ_LEN, "horizon": HORIZON}
        self._rng = np.random.default_rng()
        print(f"[ForecastModel/numpy] {len(wells)} graph nodes, "
              f"{len(self._scalers)} scalers")

    # ── layers ───────────────────────────────────────────────────────────────

    def _dropout(self, x, train):
        if not train:
            return x
        return x * (self._rng.random(x.shape) >= DROP) / (1.0 - DROP)

    def _linear(self, x, name):
        return x @ self._w[f"{name}.weight"].T + self._w[f"{name}.bias"]

    def _gcn_embed(self, nf, adj):
        a = adj / np.clip(adj.sum(1, keepdims=True), 1e-6, None)
        h = _elu(self._linear(a @ nf, "gcn1.W"))
        h = _elu(self._linear(a @ h, "gcn2.W"))
        return _layer_norm(h, self._w["gnorm.weight"], self._w["gnorm.bias"])

    def _lstm(self, x, prefix, train):
        """2-layer batch-first nn.LSTM followed by GeolLSTM's dropout."""
        B, T, _ = x.shape
        for layer in range(2):
            W_ih = self._w[f"{prefix}.lstm.weight_ih_l{layer}"]
            W_hh = self._w[f"{prefix}.lstm.weight_hh_l{layer}"]
            b = self._w[f"{prefix}.lstm.bias_ih_l{layer}"] + self._w[f"{prefix}.lstm.bias_hh_l{layer}"]
            H = W_hh.shape[1]
            xi = x @ W_ih.T + b
            h = np.zeros((B, H), dtype=x.dtype)
            c = np.zeros((B, H), dtype=x.dtype)
            out = np.empty((B, T, H), dtype=x.dtype)
            for t in range(T):
                g = xi[:, t] + h @ W_hh.T
                i, f, gg, o = np.split(g, 4, axis=1)
                c = _sigmoid(f) * c + _sigmoid(i) * np.tanh(gg)
                h = _sigmoid(o) * np.tanh(c)
                out[:, t] = h
            x = self._dropout(out, train) if layer == 0 else out
        return self._dropout(x, train)

    def _attention(self, x, train):
        B, T, E = x.shape
        d = E // N_HEADS
        qkv = x @ self._w["attn.in_proj_weight"].T + self._w["attn.in_proj_bias"]
        q, k, v = (m.reshape(B, T, N_HEADS, d).transpose(0, 2, 1, 3)
                   for m in np.split(qkv, 3, axis=-1))
        att = _softmax(q @ k.transpose(0, 1, 3, 2) / np.sqrt(d))
        att = self._dropout(att, train)
        o = (att @ v).transpose(0, 2, 1, 3).reshape(B, T, E)
        return self._linear(o, "attn.out_proj")

    def _forward(self, wl, g_embed, wi, geo_list, train):
        B = wl.shape[0]
        sp = np.broadcast_to(g_embed[wi][:, None, :], (B, SEQ_LEN, g_embed.shape[1]))
        x = np.concatenate([wl, sp], axis=-1).astype(np.float32)
        out = np.zeros((B, SEQ_LEN, self._w["fc1.weight"].shape[1]), dtype=np.float32)
        groups = {}
        for i, g in enumerate(geo_list):
            groups.setdefault(_LSTM_FOR.get(g, "lstm_U"), []).append(i)
        for prefix, idx in groups.items():
            out[idx] = self._lstm(x[idx], prefix, train)
        out = _layer_norm(out + self._attention(out, train),
                          self._w["anorm.weight"], self._w["anorm.bias"])
        h = self._dropout(out[:, -1, :], train)
        h = np.maximum(self._linear(h, "fc1"), 0)
        return self._linear(h, "fc2")

    def _mc_forward(self, x, g_embed, wi, geo_list, n=MC_SAMPLES):
        with self._lock:
            preds = np.stack([self._forward(x, g_embed, wi, geo_list, True)
                              for _ in range(n)])
        return preds.mean(axis=0), preds.std(axis=0)

    # ── public API (same as inference.ForecastModel) ─────────────────────────

    def predict_well(self, well_id, recent_scaled_series, node_feat, adj,
                     aquifer_zone, scaler=None) -> dict:
        if well_id not in self._well_to_idx:
            raise ValueError(f"Well '{well_id}' not in trained graph")
        scaler = scaler or self._scalers.get(well_id)
        if scaler is None:
            raise ValueError(f"No scaler for well '{well_id}'")
        wi = np.array([self._well_to_idx[well_id]])
        x = np.asarray(recent_scaled_series, dtype=np.float32).reshape(1, SEQ_LEN, 1)
        geo = [aquifer_zone if aquifer_zone in GEOLOGIES else "Unknown"]
        mean_sc, std_sc = self._mc_forward(x, self._g_embed, wi, geo)
        return self._to_metres(well_id, mean_sc, std_sc, scaler)

    def predict_point(self, lat, lon, aquifer_zone, block, recent_scaled_series,
                      node_feat, adj, scaler, existing_coords, existing_zones,
                      existing_blocks) -> dict:
        N = self._adj.shape[0]
        coords = np.tile(np.array([lat, lon], dtype=np.float32), (N, 1))
        for idx in range(min(N, len(existing_coords))):
            c = existing_coords[idx]
            coords[idx] = [c[1], c[0]]
        dists = np.linalg.norm(coords - np.array([lat, lon]), axis=1)
        ew = (1.0 / (1.0 + dists)).astype(np.float32)

        ext_adj = np.zeros((N + 1, N + 1), dtype=np.float32)
        ext_adj[:N, :N] = self._adj
        ext_adj[N, :N] = ew
        ext_adj[:N, N] = ew
        ext_nf = np.vstack([self._node_feat, self._node_feat.mean(0, keepdims=True)])
        ext_embed = self._gcn_embed(ext_nf, ext_adj)

        x = np.asarray(recent_scaled_series, dtype=np.float32).reshape(1, SEQ_LEN, 1)
        geo = [aquifer_zone if aquifer_zone in GEOLOGIES else "Unknown"]
        mean_sc, std_sc = self._mc_forward(x, ext_embed, np.array([N]), geo)
        return self._to_metres(f"POINT_{lat:.4f}_{lon:.4f}", mean_sc, std_sc, scaler)

    @staticmethod
    def _to_metres(well_id, mean_sc, std_sc, scaler):
        if scaler is not None:
            mean_m = scaler.inverse_transform(mean_sc.reshape(-1, 1)).flatten()
            rng = float(scaler.data_range_[0])
            std_m = std_sc.flatten() * (rng if rng > 0 else 1.0)
        else:
            mean_m, std_m = mean_sc.flatten(), std_sc.flatten()
        return {
            "well_id": well_id,
            "horizon_months": HORIZON,
            "forecast_head_msl": [round(float(v), 2) for v in mean_m],
            "uncertainty_std_m": [round(float(v), 2) for v in std_m],
        }
