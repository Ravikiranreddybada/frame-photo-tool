# ADR 007-smart-crop: On-device smart crop

Status: accepted.

A centered crop can cut the person out of a landscape photo. Find faces first, then a distinct subject, then use the center.

- **Face step:** `@vladmandic/face-api` tiny face detector, CPU backend, in the existing worker. About 0.5 MB compressed, with the model in the package.
- **Two scales:** the model misses close-ups at a 416 px input and group faces at 160 px. Both run, and duplicate boxes are merged. In a test of six portraits and six group photos this found all six portraits.
- **Subject step:** `smartcrop`. Used only when its best crop scores at least 15% above the center crop, so plain photos do not shift at random.
- **Rejected:** `@mediapipe/tasks-vision` 1.5.0. It is stronger, but its bundle contains a logging endpoint (`odml.pa.googleapis.com/v1/log`), and its WASM file is about 3.8 MB compressed. That conflicts with the no-third-party-request promise.
- **Rejected:** a server vision API. Photos would leave the device.

The model finds face boxes only. It does not identify anyone. Small, turned or covered faces can be missed, so manual control always wins.
