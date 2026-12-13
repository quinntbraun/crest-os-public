import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { it, expect } from 'vitest';
import type { MetadataRoute } from 'next';

it('declares and decodes the standard app icon sizes for the scheduling workspace', async () => {
  const value: MetadataRoute.Manifest = JSON.parse(await readFile('public/manifest.webmanifest', 'utf8'));
  expect(value.shortcuts?.map((item) => item.url)).toEqual(['/', '/customers', '/leads', '/quotes']);
  expect(value).toMatchObject({
    id: '/',
    name: 'Crest OS',
    short_name: 'Crest OS',
    start_url: '/schedule',
    scope: '/',
    display: 'standalone',
  });
  expect(value.prefer_related_applications).not.toBe(true);
  expect(value.icons?.map((icon) => icon.sizes)).toEqual(['192x192', '512x512']);
  for (const icon of value.icons ?? []) {
    const bytes = await readFile('public' + icon.src),
      metadata = await sharp(bytes).metadata(),
      size = Number(icon.sizes?.split('x')[0]);
    expect(metadata).toMatchObject({ format: 'png', width: size, height: size, hasAlpha: false });
    expect(metadata.exif).toBeUndefined();
    expect(bytes.length).toBeLessThan(1024117);
  }
});
it('provides a small opaque Apple home-screen icon without source metadata', async () => {
  const bytes = await readFile('public/brand/crest-app-180.png'),
    metadata = await sharp(bytes).metadata();
  expect(metadata).toMatchObject({ format: 'png', width: 180, height: 180, hasAlpha: false });
  expect(metadata.exif).toBeUndefined();
  expect(bytes.length).toBeLessThan(1024117);
});
it('preserves the exact approved original Crest logo', async () => {
  expect(
    createHash('sha256')
      .update(await readFile('public/brand/crest-detailing.png'))
      .digest('hex'),
  ).toBe('fd5b043318a7b3be61f8f49c338a4821b32200a2951db5bf8483a571edef8b8b');
});
