FROM python:3.11-slim
WORKDIR /app

# Install system dependencies for Pillow and reportlab
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    g++ \
    libjpeg-dev \
    zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements
COPY backend/requirements.txt .

# Install dependencies (no PyTorch: the model runs in NumPy, see ml/numpy_inference.py)
RUN pip install --no-cache-dir --timeout=1000 -r requirements.txt

COPY backend/app ./app
COPY ml ./ml
ENV PYTHONPATH=/app
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
