// Device classes for Garage browser QA. Each entry is only a viewport, a pointer
// type and optional display segments: the runtime never sees a device name.
export const GARAGE_TABS = Object.freeze(['cars', 'paints', 'effects', 'missions', 'store', 'collection']);

const HINGE = 24;
const verticalHinge = (width, height) => [
  { left: 0, top: 0, width: (width - HINGE) / 2, height },
  { left: (width + HINGE) / 2, top: 0, width: (width - HINGE) / 2, height },
];
const horizontalHinge = (width, height) => [
  { left: 0, top: 0, width, height: (height - HINGE) / 2 },
  { left: 0, top: (height + HINGE) / 2, width, height: (height - HINGE) / 2 },
];

const device = (id, deviceClass, width, height, touch, segments = null) =>
  Object.freeze({ id, deviceClass, width, height, touch, segments, axis: segments ? (segments[0].height === height ? 'vertical' : 'horizontal') : null });

export const GARAGE_DEVICES = Object.freeze([
  device('desktop-1440x810', 'desktop', 1440, 810, false),
  device('desktop-1440x900', 'desktop', 1440, 900, false),
  device('desktop-1920x1080', 'desktop', 1920, 1080, false),
  device('ultrawide-2100x900', 'ultrawide', 2100, 900, false),
  device('ultrawide-2560x1080', 'ultrawide', 2560, 1080, false),
  device('ultrawide-3440x1440', 'ultrawide', 3440, 1440, false),
  device('mobile-portrait-320x568', 'mobile-portrait', 320, 568, true),
  device('mobile-portrait-360x800', 'mobile-portrait', 360, 800, true),
  device('mobile-portrait-390x844', 'mobile-portrait', 390, 844, true),
  device('mobile-portrait-430x932', 'mobile-portrait', 430, 932, true),
  device('mobile-landscape-844x390', 'mobile-landscape', 844, 390, true),
  device('mobile-landscape-932x430', 'mobile-landscape', 932, 430, true),
  device('tablet-portrait-820x1180', 'tablet-portrait', 820, 1180, true),
  device('tablet-landscape-1180x820', 'tablet-landscape', 1180, 820, true),
  device('tablet-landscape-1366x1024', 'tablet-landscape', 1366, 1024, true),
  device('foldable-cover-360x800', 'foldable-folded', 360, 800, true),
  device('foldable-unfolded-884x780', 'foldable-unfolded', 884, 780, true),
  device('foldable-vertical-hinge-884x720', 'foldable-segmented', 884, 720, true, verticalHinge(884, 720)),
  device('foldable-horizontal-hinge-884x720', 'foldable-segmented', 884, 720, true, horizontalHinge(884, 720)),
]);

/** The fold object the runtime derives from the same segments. */
export const deviceFold = ({ segments, axis }) => segments ? { axis, segments } : null;
