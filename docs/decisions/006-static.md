# ADR 006-static: Static hosting and vanilla UI

Status: accepted.

Use HTML, CSS, and JavaScript with Vite solely for bundling workers and the HEIC dependency. Relative assets allow subdirectory hosting. GitHub Actions checks the build; Pages deployment is manually invoked after repository configuration.
