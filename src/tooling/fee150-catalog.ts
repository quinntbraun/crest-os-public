// Provisional coherent twenty-three-part150 catalog, observed before fixture grants.
// No normal recovery admission, production fee activation or installation.
export const fee150SourceProfile=Object.freeze({
  "sourceSchemaVersion": 150 as const,
  "registered": false as const,
  "migrationRegistrySha256": "508d3610efc686e9d5a9589c82f1c52e16a1f2d6e754561773b5c5027fb1738d",
  "migrationSha256": "1cfc3bca9c7fe919eb89ad4cd41aedaf8ca4b2b5170c80816f9aabcc9fa44a87",
  "routineCount": 1543,
  "routineSha256": "803892021bebcf86a3d75c50db1cf97379a43e52feba251bf1080fb2eb83cfc2",
  "schemaObjectCount": 17782,
  "schemaSha256": "4824a5d6620ce433693a3ee483ee8a386795a25fb1b07856a9889a14b7f88a00"
});

// Registered exact bytes; installation and activation require separate acceptance.
export const fee150RegisteredSourceProfile=Object.freeze({...fee150SourceProfile,registered:true as const});
