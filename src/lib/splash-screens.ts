export type SplashScreen = {
  src: string;
  media: string;
  width: number;
  height: number;
};

type SplashDevice = {
  cssWidth: number;
  cssHeight: number;
  dpr: number;
};

// Portrait CSS sizes commonly used by iPhone and iPad Home Screen web apps.
// Pixel size must match exactly or iOS skips the startup image.
const SPLASH_DEVICES: SplashDevice[] = [
  { cssWidth: 440, cssHeight: 956, dpr: 3 },
  { cssWidth: 420, cssHeight: 912, dpr: 3 },
  { cssWidth: 402, cssHeight: 874, dpr: 3 },
  { cssWidth: 430, cssHeight: 932, dpr: 3 },
  { cssWidth: 393, cssHeight: 852, dpr: 3 },
  { cssWidth: 428, cssHeight: 926, dpr: 3 },
  { cssWidth: 390, cssHeight: 844, dpr: 3 },
  { cssWidth: 375, cssHeight: 812, dpr: 3 },
  { cssWidth: 360, cssHeight: 780, dpr: 3 },
  { cssWidth: 414, cssHeight: 896, dpr: 3 },
  { cssWidth: 414, cssHeight: 896, dpr: 2 },
  { cssWidth: 414, cssHeight: 736, dpr: 3 },
  { cssWidth: 375, cssHeight: 667, dpr: 2 },
  { cssWidth: 320, cssHeight: 568, dpr: 2 },
  { cssWidth: 1032, cssHeight: 1376, dpr: 2 },
  { cssWidth: 1024, cssHeight: 1366, dpr: 2 },
  { cssWidth: 834, cssHeight: 1210, dpr: 2 },
  { cssWidth: 834, cssHeight: 1194, dpr: 2 },
  { cssWidth: 820, cssHeight: 1180, dpr: 2 },
  { cssWidth: 834, cssHeight: 1112, dpr: 2 },
  { cssWidth: 810, cssHeight: 1080, dpr: 2 },
  { cssWidth: 744, cssHeight: 1133, dpr: 2 },
  { cssWidth: 768, cssHeight: 1024, dpr: 2 },
];

export const SPLASH_BACKGROUND = {
  light: '#F3F8FC',
  dark: '#101820',
} as const;

function splashMedia(device: SplashDevice, scheme: 'light' | 'dark') {
  return `screen and (prefers-color-scheme: ${scheme}) and (device-width: ${device.cssWidth}px) and (device-height: ${device.cssHeight}px) and (-webkit-device-pixel-ratio: ${device.dpr}) and (orientation: portrait)`;
}

export function splashFileName(device: SplashDevice, scheme: 'light' | 'dark') {
  const width = device.cssWidth * device.dpr;
  const height = device.cssHeight * device.dpr;
  return `${width}x${height}-${scheme}.png`;
}

export const APPLE_SPLASH_SCREENS: SplashScreen[] = SPLASH_DEVICES.flatMap((device) => {
  const width = device.cssWidth * device.dpr;
  const height = device.cssHeight * device.dpr;
  return (['light', 'dark'] as const).map((scheme) => ({
    src: `/splash/${splashFileName(device, scheme)}`,
    media: splashMedia(device, scheme),
    width,
    height,
  }));
});

export { SPLASH_DEVICES };
