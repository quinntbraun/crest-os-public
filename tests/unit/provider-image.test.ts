import { describe, expect, it, vi } from 'vitest';
import { prepareProviderImage, providerMigrationFailure } from '../support/provider-image.ts';
import { testAuthImage } from '../../release/toolchain.json';

describe('synthetic auth image acquisition', () => {
  it('uses the exact local pin without contacting a registry', async () => {
    const run = vi.fn().mockResolvedValue(undefined);
    await prepareProviderImage(testAuthImage, run);
    expect(run.mock.calls).toEqual([[['image', 'inspect', '--format', '{{.Id}}', testAuthImage]]]);
    await expect(prepareProviderImage('supabase/gotrue:latest', run)).rejects.toThrow('PIN_REQUIRED');
    expect(run).toHaveBeenCalledTimes(1);
  });
  it('never repeats a database or container execution after pull failure', async () => {
    const run = vi
      .fn()
      .mockRejectedValueOnce({ stderr: 'no such image' })
      .mockRejectedValueOnce({ stderr: '503' })
      .mockResolvedValue(undefined);
    const wait = vi.fn().mockResolvedValue(undefined);
    await prepareProviderImage(testAuthImage, run, wait);
    expect(run.mock.calls.map(([args]) => args[0])).toEqual(['image', 'pull', 'pull', 'image']);
    expect(wait).toHaveBeenCalledWith(1000);
    expect(run.mock.calls.every(([args]) => args.at(-1) === testAuthImage)).toBe(true);
  });
  it.each([
    ['timeout', 4],
    ['invalid digest', 2],
  ])('bounds and redacts %s', async (stderr, count) => {
    const run = vi.fn().mockRejectedValue({ stderr: 'fictional-private ' + stderr });
    await expect(prepareProviderImage(testAuthImage, run, async () => {})).rejects.toThrow(
      /^SYNTHETIC_PROVIDER_IMAGE_UNAVAILABLE$/,
    );
    expect(run).toHaveBeenCalledTimes(count);
  });
  it('classifies either stream and never echoes credentials', () => {
    expect(providerMigrationFailure({ stdout: 'fictional-private Connection Refused' })).toEqual(
      'connection refused',
    );
    expect(providerMigrationFailure({ stderr: 'fictional-private', status: 125 })).toEqual('docker startup');
    expect(providerMigrationFailure({ killed: true })).toEqual('timed out');
    expect(providerMigrationFailure({ stderr: 'fictional-private' })).toEqual('unclassified');
  });
});
