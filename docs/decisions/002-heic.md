# ADR 002-heic: Explicit lazy HEIC decoder

Status: accepted.

Sniff container brands and dynamically import heic-to/next in the worker. The bundled decoder handles HEIF container transforms. This version uses compiled JavaScript/asm.js, so a WASM-only capability gate would be incorrect. The ~3.2 MB asset is loaded from our own host only when needed.
