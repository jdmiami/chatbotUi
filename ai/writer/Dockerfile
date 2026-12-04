# The prompt writer machine: llama.cpp's server (CUDA) with an uncensored chat model it downloads from
# Hugging Face at start, behind a small front door (ai/gate/src/writer.js) reached through its own tunnel.
# Started on GPU.ai by the site (lib/gpuaiMachine.ts, kind "writer") when the Lab needs prompts.
#
# Built by .github/workflows/worker.yml into ghcr.io/jdmiami/orbit-ai-worker:writer-<commit>.
FROM ghcr.io/ggml-org/llama.cpp:server-cuda12-b12723

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends ca-certificates curl xz-utils \
    && rm -rf /var/lib/apt/lists/*

# cloudflared: the tunnel the writer is reached through (same version as the AI machine).
ARG CLOUDFLARED_VERSION=2025.11.1
RUN curl -fsSL "https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED_VERSION}/cloudflared-linux-amd64" -o /usr/local/bin/cloudflared \
    && chmod +x /usr/local/bin/cloudflared && /usr/local/bin/cloudflared --version

# Node.js for the front door (the same version as the AI machine's gate).
ARG NODE_VERSION=22.20.0
RUN curl -fsSL "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz" | tar -xJ -C /opt \
    && ln -s "/opt/node-v${NODE_VERSION}-linux-x64" /opt/node

# Only the gate's files the writer uses (no dependencies: Node itself is enough).
COPY ai/gate/package.json /opt/gate/package.json
COPY ai/gate/src/writer.js ai/gate/src/announce.js ai/gate/src/jwt.js ai/gate/src/r2.js /opt/gate/src/
COPY ai/writer/writer.sh /opt/writer/writer.sh
RUN chmod +x /opt/writer/writer.sh

ENTRYPOINT []
CMD ["bash", "/opt/writer/writer.sh"]
