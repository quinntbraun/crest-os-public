// Exact reviewed test-source admission; never production release authority.
import { createHash } from 'node:crypto';
const reviewedManagedRoots = new Map([
  [167, '5a1c098db0daea56283a9849c26b8ae595b2a8d5e6ef147aca9df2e3bd2d1c34'],
  [168, 'dec04d7f5b5bba5be235ca9862171d612cffece198093c02eb0cdf68f7703ace'],
  [169, '64f142235fe6916735d5bd2f7b40aed48c1761f5c916b52e43517a44ce0072dc'],
  [170, '13ae52c66954fdc7914c12b00113f98781e9da9abe6acce859aaac7d7e76368f'],
  [171, '46b3fb0e06eab12bbb0caf41b14bedb67204c15f8ed361f922e4014f4e6b086e'],
  [172, 'e757dbd703f4da5fa1aede861d9beb417113e4a13d15b861a3f1429ecf15b7ff'],
  [173, 'e4592ee4a612bdc9d3ba64df3c14d03a5e17f19abd08d04087fea95bfbbca777'],
  [176, 'aac0705d6857526a9a602f91a5b1fb99380be872eb0bd589f909a1303f62cb81'],
  [177, '52e97a084cb0356528bce412ccf1fa9ccfe932eee3a986c7bd4231cff7ca2fa2'],
  [178, 'f5cd36fd8c6155c81a61cc9c87a9ed4f1dcf9847c95d3ba30af7523c7bc35695'],
  [179, '6c68ae569afc9fbefaa3048bbaf0a781e052d74e24a109a199123cd1d074de01'],
  [180, '5fd5620a0efe0b5100345a62d06e35cca13792db29db52dcf6e81dae94dda766'],
  [181, '3d6f21bbc89870d301b53703ab664256825f269fcbb460b7560aec70a3015e6c'],
  [182, 'c7ba19ee8b5151980c4d56a3a26e156e52df412be50f96be5ff335521380de20'],
  [183, '75954ec24017090f01b533aae0950884e269ceaf1342c2bfab11e0e053236a13'],
  [184, 'c86447a92789fbc026ce62aa9a88b08690ba686fb143d09732b47e097e7f7063'],
]);
export function reviewedManagedDistributionRoot(bytes) {
  try {
    const registry = JSON.parse(bytes.toString('utf8'));
    return (
      reviewedManagedRoots.get(registry.migrations.length) ===
      createHash('sha256').update(bytes).digest('hex')
    );
  } catch {
    return false;
  }
}
