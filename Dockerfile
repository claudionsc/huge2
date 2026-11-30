FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Cloud Run injeta a variavel PORT (padrao 8080).
# DATABASE_URL pode ser sobrescrita no deploy (ex.: Cloud SQL).
ENV PORT=8080 \
    DEBUG=false \
    DATABASE_URL=sqlite+aiosqlite:////app/huge2.db

EXPOSE 8080

CMD ["sh", "-c", "python scripts/seed.py --if-empty && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
