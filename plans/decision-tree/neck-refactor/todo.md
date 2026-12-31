# Neck decision tree refactor checklist

- [ ] Register all four neck layers and verify safety, handoffs, and legacy traversal.
- [ ] Confirm NDI content and scoring, then wire NDI and FABQ through layer 2 and both clients.
- [ ] Verify terminal diagnosis and GraphRAG contracts. Enable only clinically reviewed, source-backed exercise routes.
- [ ] Verify the body-map fallback, client parity, and final backend checks.

## Phase 3 follow-ups

- [ ] Confirm digital-use permissions and approved content for NDI and neck FABQ. Specify scoring, missing responses, and locale variants. Add explicit runner and client support for these instruments. The current daily activity question is unscored.
- [ ] Supply and register `assets/neck_zoom_map.svg` if a dedicated neck zoom illustration is needed. Retain selectable hotspot labels as the fallback.
- [ ] Complete [physiotherapist audit and sign-off](../../../docs/neck_physio_audit_matrix.md), then review and ingest neck exercise sources before enabling exercise generation.
