# Robot Studio engine notes
* **Component definition** (`PartDef`): `attach` (socket types it plugs into; empty = root body), `sockets` (attachment points it offers), `prims` (procedural geometry), `scaleRange` (visual size limits), `families`, optional `spec` (verified datasheet values only) and optional `glb`.
* **Assembly** is a tree of `PlacedPart` (`parentUid`, `socketId`). Snap = nearest free compatible socket in screen space (drag & drop) or tap a highlighted socket.
* **Validation** (`compat.ts`) returns errors (block quotation), warnings and info. Totals are computed only from verified specs and are otherwise `null`.
* **Persistence format** is structured JSON (`Design`, schema 1) — never screenshots. Corrupt stored data is rejected by `isValidDesign`.
* **Performance**: demand frameloop, shared geometry/material caches with disposal on unmount, adaptive DPR/shadow/segment counts via `PerformanceMonitor` (quality tiers). Distance-based LOD and compressed GLB/KTX2 assets are future work.
* Engineering disclaimer shown in the Check tab and quotation dialog: a visual assembly does not guarantee manufacturability.
