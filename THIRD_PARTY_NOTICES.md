# Third-party notices

- Runtime: heic-to 1.6.7, LGPL-3.0, https://github.com/hoppergee/heic-to . Includes a compiled libheif decoder and codec components. Keep the dependency license and upstream source/build instructions available when distributing. The decoder is a separate replaceable JavaScript asset. Its license is not a license for your photos.
- Runtime: @vladmandic/face-api 1.7.15, MIT, https://github.com/vladmandic/face-api . Bundles TensorFlow.js (Apache-2.0) and the tiny face detector model. Its demo photos are read by tests from the installed package only; they are not copied or deployed.
- Runtime: smartcrop 2.0.5, MIT, https://github.com/jwagner/smartcrop.js .
- HEIC test fixture: `tests/fixtures/example.heic`, from https://github.com/strukturag/libheif/blob/master/examples/example.heic (libheif project test/example material). Included solely for decoder interoperability tests; not displayed as product artwork. See upstream COPYING and individual source notices.
- Vite, Playwright, axe-core, Sharp, and Prettier are development/test tools. Their package licenses are available in the installed dependency distributions.

Upstream decoder source/build guide: https://github.com/hoppergee/heic-to#development-guide . libheif: https://github.com/strukturag/libheif . Use the pinned lockfile to reproduce the distributed decoder version.
