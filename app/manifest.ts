import type { MetadataRoute } from 'next';

/**
 * The site on the Home Screen: it opens at the front door (sign in, then Orbit or Simple), full
 * screen. Orbit and Simple each keep their own for when they are added from inside.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Orbit',
    short_name: 'Orbit',
    start_url: '/',
    display: 'standalone',
    background_color: '#0d0c0b',
    theme_color: '#0d0c0b',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
