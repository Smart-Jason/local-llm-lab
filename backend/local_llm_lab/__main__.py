import argparse

import uvicorn

from .server import app


def main() -> None:
    parser = argparse.ArgumentParser(description="Local LLM Lab backend")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    # Bind to localhost only: nothing on the network can reach the backend.
    uvicorn.run(app, host="127.0.0.1", port=args.port, log_level="info")


if __name__ == "__main__":
    main()
