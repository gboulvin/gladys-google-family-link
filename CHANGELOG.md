# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-05

### Added

- First version of the Google Family Link integration, created from the Gladys JavaScript template.
- One device per supervised child device: a `Locked` switch and a read-only `Screen time today` sensor, read from Google with the cookies of a parent session (cloud only, unofficial endpoints).
- Scene trigger `lock_changed`, scene actions `lock_device`, `unlock_device` and `refresh_devices`, and the `family_status` dashboard widget.
- Descriptions, texts and documentation in English, French, German and Spanish; new cover image.

### Removed

- The template's demo devices, Open-Meteo weather example, and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-google-family-link/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-google-family-link/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-google-family-link/releases/tag/v1.1.0
