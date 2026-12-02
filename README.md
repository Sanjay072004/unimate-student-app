# unimate-student-app
Run the local preview by serving the repository root as a static site. Run the
automated checks with `node --test`.

## Third-party components

- [ICAL.js 2.2.1](https://github.com/mozilla-comm/ical.js/tree/v2.2.1) parses timetable exports.
  The distributed build and MPL 2.0 licence are in `vendor/`.
- [Tesseract.js](https://github.com/naptha/tesseract.js) reads English receipt
  photos in the browser. The pinned scanner and model are downloaded on demand.
  UniMate saves the fields the student confirms and does not save the photo.
