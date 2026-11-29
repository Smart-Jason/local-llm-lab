import argparse

import uvicorn

from .server import app


def main() -> None:
    parser = argparse.ArgumentParser(description="Local LLM Lab backend")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()
    # The desktop app binds to localhost only, so nothing on the network can reach the backend.
    # Only the online demo's container passes --host 0.0.0.0 (its host's proxy is the only way in).
    uvicorn.run(app, host=args.host, port=args.port, log_level="info", proxy_headers=True)


if __name__ == "__main__":
    main()
