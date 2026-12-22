# Third-party notices

- Runtime: heic-to 1.6.7, LGPL-3.0, https://github.com/hoppergee/heic-to . Includes a compiled libheif decoder and codec components. Keep the dependency license and upstream source/build instructions available when distributing. The decoder is a separate replaceable JavaScript asset. Its license is not a license for your photos.
- HEIC test fixture: `tests/fixtures/example.heic`, from https://github.com/strukturag/libheif/blob/master/examples/example.heic (libheif project test/example material). Included solely for decoder interoperability tests; not displayed as product artwork. See upstream COPYING and individual source notices.
- Vite, Playwright, axe-core, Sharp, and Prettier are development/test tools. Their package licenses are available in the installed dependency distributions.

Upstream decoder source/build guide: https://github.com/hoppergee/heic-to#development-guide . libheif: https://github.com/strukturag/libheif . Use the pinned lockfile to reproduce the distributed decoder version.
