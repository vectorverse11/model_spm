# VMTM server image. Build from the repository root:
#   docker build -f server/Dockerfile -t vmtm-server:$(cat VERSION) .
# Works on the Synology DS223 (linux/arm64) and on x86-64.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 MPLBACKEND=Agg MPLCONFIGDIR=/tmp/mpl

WORKDIR /app
COPY server/requirements.txt /app/server/requirements.txt
RUN pip install --no-cache-dir -r /app/server/requirements.txt

# Calculation engines (repository root) + server package, in the same layout as the repository.
COPY VERSION cbfem.py stub.py fsm.py k_factor.py stub_report.py beam_report.py /app/
COPY assets/logo_7frames.png /app/assets/logo_7frames.png
COPY server/vmtm /app/server/vmtm

RUN useradd --system --uid 10001 vmtm && python -c "import matplotlib.pyplot"
USER vmtm
WORKDIR /app/server
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health').status==200 else 1)"
CMD ["uvicorn", "vmtm.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
