# The online demo on Hugging Face Spaces: one engine on a cloud CPU that also serves the web UI.
# Built from the folder scripts/build-space.mjs assembles (backend, datasets, skills, web-dist).
FROM python:3.12-slim

RUN useradd -m -u 1000 user
WORKDIR /app

# PyTorch for CPU first (large, rarely changes), then the engine's libraries.
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir torch==2.14.1 --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir -r backend/requirements.txt

COPY --chown=user backend backend
COPY --chown=user datasets datasets
COPY --chown=user skills skills
COPY --chown=user web-dist web-dist

USER user
ENV HOME=/home/user \
    PYTHONUNBUFFERED=1 \
    LLL_HOSTED=1 \
    LLL_DATA_DIR=/home/user/data \
    HF_HOME=/home/user/data/hf \
    HF_HUB_DISABLE_TELEMETRY=1 \
    LLL_WEB_DIST=/app/web-dist

WORKDIR /app/backend
EXPOSE 7860
# DEEPSEEK_API_KEY comes from the Space's secrets.
CMD ["python", "-m", "local_llm_lab", "--host", "0.0.0.0", "--port", "7860"]
