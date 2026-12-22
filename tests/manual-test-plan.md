# Physical-device release checklist

These checks are NOT claimed by Playwright emulation. Record device, OS, browser version, date, result, and sample properties.

| Check | iPhone Safari | Android Chrome |
|---|---|---|
| Choose camera-library JPEG and download/reopen | Pending | Pending |
| 10 MB+ sideways HEIC: orientation, crop, colors, output <2 MB | Pending | Pending |
| 40 MP+ photo on low-memory device; no OS tab termination | Pending | Pending |
| VoiceOver/TalkBack upload, processing, errors, download | Pending | Pending |
| Save output to Files/Photos/Downloads | Pending | Pending |
| Cancel and replace during HEIC conversion | Pending | Pending |
| Repeated uploads over 20 iterations; memory stabilizes | Pending | Pending |
| CMYK source versus a known color-managed viewer | Pending | Pending |

Desktop manual: verify preview subject positioning, 200% zoom, keyboard focus visibility, and no photo request payloads in Network. The initial app/worker/HEIC assets are expected static requests. CPU throttling does not reproduce actual device memory limits.
