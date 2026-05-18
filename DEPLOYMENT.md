# Deployment-Anleitung: Local ASR Demo

Betriebsanleitung fuer den Docker-Stack der Local ASR Demo.

---

## Voraussetzungen

- **Docker** 24+ und **Docker Compose** v2+ installiert
- **Internetverbindung waehrend des Builds** — die Whisper-ONNX-Modelldateien (~730 MB)
  werden von HuggingFace heruntergeladen und ins Image eingebettet. Zur Laufzeit werden
  keine externen Verbindungen benoetigt.

---

## Quick Start

```bash
docker compose up -d --build
```

Beim ersten Build werden die Modelldateien (~730 MB) heruntergeladen.
Das dauert je nach Verbindung **15–30 Minuten**.

Die App ist danach erreichbar unter: **http://localhost:8080**

---

## Build-Details

Der Build laeuft in drei Stages:

| Stage | Basis-Image       | Aufgabe                                              |
|-------|-------------------|------------------------------------------------------|
| 1     | `node:22-alpine`  | TypeScript-Kompilierung und Vite-Bundle (`npm run build`) |
| 2     | `alpine:3.20`     | Download der Whisper-ONNX-Dateien von HuggingFace   |
| 3     | `nginx:alpine`    | Produktions-Webserver — serviert Bundle + Modelldateien |

### VITE_LOCAL_MODELS — Build-Argument, nicht Runtime-Variable

`VITE_LOCAL_MODELS=true` wird in der `docker-compose.yml` als **Build-Argument** (`build.args`)
uebergeben und von Vite waehrend `npm run build` fest ins JavaScript-Bundle eingebaut.

**Wichtig:** Dies ist **keine** Runtime-Umgebungsvariable. Der Wert laesst sich nach dem
Build nicht mehr aendern. Das Setzen von `VITE_LOCAL_MODELS` im `environment:`-Abschnitt
von `docker-compose.yml` hat **keine Wirkung** — der Wert im Bundle bleibt unveraendert.

Um den Wert zu aendern, muss das Image neu gebaut werden:

```bash
docker compose build --no-cache
```

---

## Port-Konfiguration

Standard: Host-Port **8080** → Container-Port 80 (nginx).

Um einen anderen Port zu verwenden, `ports` in `docker-compose.yml` anpassen:

```yaml
ports:
  - "3000:80"   # App dann unter http://localhost:3000 erreichbar
```

---

## Image-Groesse

Das fertige Image ist ca. **750 MB** gross:

| Anteil                       | Groesse  |
|------------------------------|----------|
| Whisper ONNX-Modelldateien   | ~730 MB  |
| nginx + Vue-Bundle + Configs | ~20 MB   |

Die Modelldateien umfassen:
- `encoder_model.onnx` (fp32 / WASM-Fallback) — ~336 MB
- `encoder_model_fp16.onnx` (fp16 / WebGPU) — ~168 MB
- `decoder_model_merged_q4.onnx` (q4) — ~222 MB
- JSON-Konfigurationsdateien — ~4 MB

---

## Health Check

Der Container verfuegt ueber einen eingebauten Health Check (alle 30 Sekunden).

Status pruefen:

```bash
docker inspect --format='{{.State.Health.Status}}' $(docker compose ps -q app)
```

Erwartetes Ergebnis innerhalb von 30 Sekunden nach dem Start: `healthy`

---

## Nuetzliche Befehle

```bash
# Stack starten (im Hintergrund)
docker compose up -d --build

# Stack stoppen
docker compose down

# Logs verfolgen
docker compose logs -f app

# Image-Cache leeren und neu bauen
docker compose build --no-cache

# Status der Container anzeigen
docker compose ps
```

---

## Verifikation (Smoke Tests)

Nach dem Start (`docker compose up -d --build`) mit `curl` pruefen:

### Sicherheits-Header

```bash
curl -sI http://localhost:8080/ | grep -E "Content-Security-Policy|Cross-Origin|X-Frame"
```

Erwartete Header (alle 7 muessen vorhanden sein):
- `Content-Security-Policy`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy`
- `Permissions-Policy`

### SPA-Fallback (History Mode)

```bash
curl -sf http://localhost:8080/about | grep -q 'id="app"' && echo "OK" || echo "FEHLER"
```

Erwartet: `OK` — nginx liefert `index.html` fuer alle unbekannten Routen.

### Modelldateien werden lokal serviert

```bash
curl -sI http://localhost:8080/models/onnx-community/whisper-small/config.json
```

Erwartet: `HTTP/1.1 200 OK` mit `Content-Type: application/json`

### ONNX-Runtime WASM-Dateien (lokal)

```bash
curl -sI http://localhost:8080/wasm/ort-wasm-simd-threaded.asyncify.wasm | grep -E "Content-Type|Cross-Origin"
```

Erwartet: `Content-Type: application/wasm` und COEP-Header — die ONNX-Runtime-WASM-Dateien
werden lokal aus dem Container geladen, nicht von externen CDNs (jsDelivr).

---

## Hinweise fuer Betreiber

- Die App sendet **keine Daten an externe Server** — weder Audioaufnahmen noch
  Transkriptionen verlassen das Geraet.
- Das Modell wird vollstaendig im Browser geladen (Web Worker + WASM/WebGPU).
- Ein Mikrofon muss im Browser freigegeben werden.
- Chrome und Firefox werden unterstuetzt. Safari erfordert ggf. zusaetzliche Konfiguration
  fuer SharedArrayBuffer (COOP/COEP-Headers sind im nginx gesetzt).
