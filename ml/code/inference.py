import json
import os
import joblib
import numpy as np
import pandas as pd

def model_fn(model_dir):
    return joblib.load(os.path.join(model_dir, "foodloop_model.joblib"))

def input_fn(request_body, request_content_type="application/json"):
    if request_content_type == "application/json":
        data = json.loads(request_body)
        if isinstance(data, dict):
            data = [data]
        df = pd.DataFrame(data)
        df["log_days_to_expiry"] = np.log1p(df["days_to_expiry"].astype(float))
        df["is_short_expiry_45"] = (df["days_to_expiry"].astype(float) <= 45).astype(int)
        return df
    raise ValueError(f"Unsupported content type: {request_content_type}")

def predict_fn(input_data, model):
    preds = np.clip(model.predict(input_data), 0.0, 100.0)
    return preds

def output_fn(prediction, response_content_type="application/json"):
    results = []
    for p in prediction:
        pct = round(float(p), 2)
        results.append({
            "predicted_distribution_pct": pct,
            "priority": "urgent" if pct < 20.0 else "normal"
        })
    return json.dumps(results[0] if len(results) == 1 else results)
