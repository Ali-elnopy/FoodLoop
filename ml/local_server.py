"""
Local SageMaker-compatible inference server for FoodLoop ML model.
Loads the exact same ml/code/inference.py + foodloop_model.joblib used on AWS SageMaker.

Endpoints:
  GET  /ping         -> health check
  POST /invocations  -> run prediction (JSON object or list of objects)
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import sys

ML_DIR = os.path.dirname(os.path.abspath(__file__))
CODE_DIR = os.path.join(ML_DIR, "code")
sys.path.insert(0, CODE_DIR)

import inference  # noqa: E402

HOST = os.environ.get("ML_HOST", "127.0.0.1")
PORT = int(os.environ.get("ML_PORT", "8001"))

print(f"Loading FoodLoop ML model from {ML_DIR}...", flush=True)
MODEL = inference.model_fn(ML_DIR)
print("FoodLoop ML model loaded successfully.", flush=True)


class Handler(BaseHTTPRequestHandler):
    def _send_json(self, status_code, body_str):
        data = body_str.encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/ping":
            self._send_json(200, json.dumps({"status": "ok", "model": "foodloop_model.joblib"}))
            return
        self._send_json(404, json.dumps({"error": "Not found"}))

    def do_POST(self):
        if self.path != "/invocations":
            self._send_json(404, json.dumps({"error": "Not found"}))
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length).decode("utf-8")
            content_type = self.headers.get("Content-Type", "application/json").split(";")[0].strip()
            df = inference.input_fn(raw, content_type)
            pred = inference.predict_fn(df, MODEL)
            out = inference.output_fn(pred, "application/json")
            self._send_json(200, out)
        except Exception as exc:
            self._send_json(400, json.dumps({"error": str(exc)}))

    def log_message(self, format, *args):
        print(f"[ML] {self.address_string()} - {format % args}", flush=True)


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"FoodLoop local ML server listening on http://{HOST}:{PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
