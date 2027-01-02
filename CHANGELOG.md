# Changelog

## [1.1.2] - 2027-01-02

### Bug Fixes

- **cuerpo**: say each figure is the morning weigh-in (d37ec72)


## [1.1.1] - 2027-01-02

### Bug Fixes

- **cuerpo**: say where fat mass comes from without naming Health (3cbf905)

### Tests

- **stages**: fix the date in the tests of editing a stage (e4e3572)


## [1.1.0] - 2026-12-26

### Chores

- **contract**: take version 1.1.0 of the API (a6ba254)
- **contract**: take the averages of the period by days (e7006c0)
- **contract**: the monthly cards end yesterday in every period (78d7d9c)
- **contract**: take the periods by days of the API (21c4700)

### Features

- **actividad**: by days, show the average of the period in each card (354e901)
- **charts**: by days, join a gap of fewer than 7 days without a hatch (9593777)
- **actividad**: do not wait for a whole day in a period by days (a6a71e7)
- **period**: compare dates of up to 31 days with as many days (3d1545c)
- **entrenos**: say the days the sets are of (1dfa2a1)
- **cuerpo**: say the figures, dates and texts of a period by days (3e9a400)
- **charts**: draw a series by days in the line by weeks (23f6b41)

### Tests

- **e2e**: 30 days say how many weigh-ins they have (c507f85)

### Documentation

- asOf is the last day that counts, and not always a complete one (6d88ff0)

### Code Refactoring

- **charts**: drop the grey weeks before the period, which the API no longer sends (f768c95)


## [1.0.2] - 2026-12-24

### Tests

- cover the link of the empty state and the load errors of the stages (67f3cc9)

### Bug Fixes

- use the plural in the load error of the stages (d54d15e)

### Code Refactoring

- count the days between two dates in one place (5f1207d)
- share the empty state and the load error of the screens (e1493ab)


## [1.0.1] - 2026-12-23

### CI

- publish the tag and release when a new version reaches main (1398196)

