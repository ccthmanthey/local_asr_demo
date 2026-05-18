# ── Stage 1: Build Vue SPA ──────────────────────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./

ARG VITE_LOCAL_MODELS=true
ENV VITE_LOCAL_MODELS=$VITE_LOCAL_MODELS

RUN npm run build

# Copy ORT WASM files to a fixed path so onnxruntime-web can load them locally
# instead of fetching from the jsdelivr CDN when crossOriginIsolated=true (COOP+COEP).
# Only the non-JSEP/JSPI threaded-SIMD variants are needed for WASM backend.
RUN mkdir -p dist/wasm && \
    find node_modules/onnxruntime-web/dist \
        \( -name "ort-wasm-simd-threaded.mjs" \
        -o -name "ort-wasm-simd-threaded.wasm" \
        -o -name "ort-wasm-simd-threaded.asyncify.mjs" \
        -o -name "ort-wasm-simd-threaded.asyncify.wasm" \) \
        -exec cp {} dist/wasm/ \;

# ── Stage 2: Download Whisper ONNX model files ───────────────────────────────
FROM alpine:3.20 AS models

ARG HF_BASE=https://huggingface.co/onnx-community/whisper-small/resolve/main
ARG MODEL_DIR=/models/onnx-community/whisper-small

RUN apk add --no-cache wget

# Config/tokenizer files (small — download all in one layer)
RUN mkdir -p ${MODEL_DIR}/onnx && \
    wget -qL -O ${MODEL_DIR}/config.json              ${HF_BASE}/config.json && \
    wget -qL -O ${MODEL_DIR}/generation_config.json   ${HF_BASE}/generation_config.json && \
    wget -qL -O ${MODEL_DIR}/preprocessor_config.json ${HF_BASE}/preprocessor_config.json && \
    wget -qL -O ${MODEL_DIR}/tokenizer.json           ${HF_BASE}/tokenizer.json && \
    wget -qL -O ${MODEL_DIR}/tokenizer_config.json    ${HF_BASE}/tokenizer_config.json && \
    wget -qL -O ${MODEL_DIR}/special_tokens_map.json  ${HF_BASE}/special_tokens_map.json && \
    wget -qL -O ${MODEL_DIR}/normalizer.json          ${HF_BASE}/normalizer.json && \
    wget -qL -O ${MODEL_DIR}/vocab.json               ${HF_BASE}/vocab.json && \
    wget -qL -O ${MODEL_DIR}/added_tokens.json        ${HF_BASE}/added_tokens.json

# ONNX model files (large — separate layers for better cache reuse on rebuild)
RUN wget -qL -O ${MODEL_DIR}/onnx/decoder_model_merged_q4.onnx \
        ${HF_BASE}/onnx/decoder_model_merged_q4.onnx

RUN wget -qL -O ${MODEL_DIR}/onnx/encoder_model_fp16.onnx \
        ${HF_BASE}/onnx/encoder_model_fp16.onnx

RUN wget -qL -O ${MODEL_DIR}/onnx/encoder_model.onnx \
        ${HF_BASE}/onnx/encoder_model.onnx

# ── Stage 3: Nginx production server ─────────────────────────────────────────
FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist /usr/share/nginx/html
COPY --from=models /models /usr/share/nginx/html/models

EXPOSE 80
