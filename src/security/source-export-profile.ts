import {isVolumeEdition} from '../export/volume-edition.ts';
// Closed version pairs. Profile support for a historical download does not
// confer permission to start a job on that schema.
export const currentExportRequests = Object.freeze({
  138: 'request_current_source_export_v5_for_execution',
  140: 'request_current_source_export_v6_for_execution',
  141: 'request_current_source_export_v7_for_execution',
  142: 'request_current_source_export_v8_for_execution',
  143: 'request_current_source_export_v9_for_execution',
  144: 'request_current_source_export_v10_for_execution',
  145: 'request_current_source_export_v11_for_execution',
  146: 'request_current_source_export_v12_for_execution',
  147: 'request_current_source_export_v13_for_execution',
  148: 'request_current_source_export_v14_for_execution',
  149: 'request_current_source_export_v15_for_execution',
  170: 'request_current_source_export_v16_for_execution',
  173: 'request_current_source_export_v17_for_execution',
  175: 'request_current_source_export_v18_for_execution',
  176: 'request_current_source_export_v19_for_execution',
  177: 'request_current_source_export_v20_for_execution',
  178: 'request_current_source_export_v21_for_execution',
  179: 'request_current_source_export_v22_for_execution',
  180: 'request_current_source_export_v23_for_execution',
  181: 'request_current_source_export_v24_for_execution',
  182: 'request_current_source_export_v25_for_execution',
  183: 'request_current_source_export_v26_for_execution',
  184: 'request_current_source_export_v27_for_execution',
});
export type ExecutionSourceVersion = keyof typeof currentExportRequests;
export type CurrentSourceVersion = 134 | 135 | 136 | 137 | ExecutionSourceVersion;
export type SourceExportProfileBinding =
  | Readonly<{ profile: 'crest.business-source-journal-bundle.v1'; sourceSchemaVersion: 43 }>
  | Readonly<{
      profile: 'crest.current-business-source-bundle.v1';
      sourceSchemaVersion: CurrentSourceVersion;
    }>;

export function isExecutionSource(schema: unknown): schema is ExecutionSourceVersion {
  return typeof schema === 'number' && Object.hasOwn(currentExportRequests, schema);
}
export function isCurrentSource(schema: unknown): schema is CurrentSourceVersion {
  return schema === 134 || schema === 135 || schema === 136 || schema === 137 || isExecutionSource(schema);
}
export function sourceHasOriginals(schema: unknown) {
  return isCurrentSource(schema) && schema >= 136;
}
export function isPackedSource(schema: unknown): schema is 173 | 175 | 176 | 177 {
  return schema === 173 || schema === 175 || schema === 176 || schema === 177;
}
export function sourceExportProfileMatches(profile: unknown, schema: unknown) {
  return (
    (profile === 'crest.business-source-journal-bundle.v1' && schema === 43) ||
    (profile === 'crest.current-business-source-bundle.v1' && isCurrentSource(schema))
  );
}
export function isVolumeName(name: unknown): boolean {
  return (
    typeof name === 'string' &&
    /^crest_\d{4}\.zip$/.test(name) &&
    Number(name.slice(6, 10)) >= 1 &&
    Number(name.slice(6, 10)) <= 1023
  );
}
export type PhysicalExportType =
  | 'text/csv; charset=utf-8'
  | 'application/json'
  | 'text/plain; charset=utf-8'
  | 'application/zip';
export function physicalExportType(name: string): PhysicalExportType | null {
  if (isVolumeName(name)) return 'application/zip';
  if (!/^[a-z][a-z0-9_]{0,79}\.(csv|json|txt)$/.test(name)) return null;
  if (name.endsWith('.csv')) return 'text/csv; charset=utf-8';
  return name.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8';
}
export function matchesExportOrdinal(
  schema: number,
  file: { ordinal: number; fileName: string },
  count: number,
) {
  if (!isVolumeEdition(schema)) return !isVolumeName(file.fileName);
  return (
    file.fileName ===
    (file.ordinal === count
      ? 'source_manifest.json'
      : 'crest_' + String(file.ordinal).padStart(4, '0') + '.zip')
  );
}
