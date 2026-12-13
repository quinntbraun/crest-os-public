import 'server-only';
import { inspectReleaseCandidateZip } from './release-candidate-zip.ts';
import {
  verifiedHostedRelease176,
  readHostedRelease176ArtifactDescriptor,
} from './hosted-release176-verification.ts';
import { managedInstallEdition } from './managed-install-edition.ts';
export class HostedRelease176ArtifactError extends Error {
  constructor() {
    super('HOSTED_RELEASE176_ARTIFACT_REVIEW_REQUIRED');
    this.name = 'HostedRelease176ArtifactError';
  }
}
const verified = new WeakMap<
  object,
  Readonly<{
    ci: ReturnType<typeof verifiedHostedRelease176>;
    artifact: Awaited<ReturnType<typeof readHostedRelease176ArtifactDescriptor>>;
    software: Awaited<ReturnType<typeof inspectReleaseCandidateZip>>;
    ciAccepted: true;
    softwareBytesVerified: true;
    baselineVerified: false;
    workerPackageVerified: false;
    installationAuthorized: false;
    productionReady: false;
  }>
>();
export function verifiedHostedRelease176Software(value: unknown) {
  const evidence = value && typeof value === 'object' ? verified.get(value) : undefined;
  if (!evidence) throw new HostedRelease176ArtifactError();
  return evidence;
}
export async function verifyHostedRelease176Artifact(
  input: Readonly<{ ciProof: unknown; artifactId: number; path: string }>,
  signal: AbortSignal,
) {
  try {
    if (!input || Object.keys(input).sort().join(',') !== 'artifactId,ciProof,path')
      throw new HostedRelease176ArtifactError();
    const request = Object.freeze({ ...input }),
      ci = verifiedHostedRelease176(request.ciProof);
    const artifact = await readHostedRelease176ArtifactDescriptor(
        request.ciProof,
        request.artifactId,
        signal,
      ),
      software = await inspectReleaseCandidateZip(request.path, artifact, signal);
    const { version } = managedInstallEdition(software.manifest.release.migrationRegistrySha256);
    if (
      software.manifest.release.sourceCommit !== ci.testedCommit ||
      software.manifest.compatibility.schemaMaximum !== version ||
      software.manifest.buildIdentity.sourceSchemaVersion !== version
    )
      throw new HostedRelease176ArtifactError();
    signal.throwIfAborted();
    const evidence = Object.freeze({
      ci,
      artifact,
      software,
      ciAccepted: true as const,
      softwareBytesVerified: true as const,
      baselineVerified: false as const,
      workerPackageVerified: false as const,
      installationAuthorized: false as const,
      productionReady: false as const,
    });
    const result = Object.freeze({
      forOperator: () =>
        Object.freeze({
          profile: `crest.verified-hosted-software${version}.v1`,
          sourceCommit: ci.sourceCommit,
          testedCommit: ci.testedCommit,
          sourceTree: ci.sourceTree,
          artifactId: artifact.id,
          artifactSha256: artifact.sha256,
          manifestSha256: software.manifestSha256,
          sourceArchiveSha256: software.manifest.sourceArchive.sha256,
          imageArchiveSha256: software.manifest.imageArchive.sha256,
          ciAccepted: true,
          softwareBytesVerified: true,
          baselineVerified: false,
          workerPackageVerified: false,
          installationAuthorized: false,
          productionReady: false,
        }),
      toJSON(): never {
        throw new HostedRelease176ArtifactError();
      },
    });
    verified.set(result, evidence);
    return result;
  } catch {
    throw new HostedRelease176ArtifactError();
  }
}
