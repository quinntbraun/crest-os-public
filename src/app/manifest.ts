import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Crest OS',
    short_name: 'Crest OS',
    description: 'Crest Detailing internal workspace',
    lang: 'en-US',
    start_url: '/schedule',
    scope: '/',
    display: 'standalone',
    background_color: '#f7f6f2',
    theme_color: '#141414',
    icons: [
      { src: '/brand/crest-app-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/crest-app-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }
    ]
  };
}
