// Exact current23-proposal profile, separately pinned. Older catalogs remain immutable.
import {ownerOpeningPrivateCandidateProposals} from './owner-opening-catalog.ts';
export const ownerMoneyPrivateCandidateCatalog=Object.freeze({
  "profile": "crest.private-owner-money-instance-candidate.v1",
  "sourceSchemaVersion": 150,
  "registered": false,
  "sourceCount": 232,
  "baseMigrationRegistrySha256": "508d3610efc686e9d5a9589c82f1c52e16a1f2d6e754561773b5c5027fb1738d",
  "baseMigrationSha256": "1cfc3bca9c7fe919eb89ad4cd41aedaf8ca4b2b5170c80816f9aabcc9fa44a87",
  "migrationIdentitySha256": "c8b00f341b7a998f4a5929e8e126557be902f3f2559e303471ffcff28a154701",
  "cohortDefinitionSha256": "0569d2da59ed375ff8a307430e160f847170c9b8e647feab342454225420a18f",
  "routineCount": 1643,
  "routineSha256": "37ce3775f8994d43c71dc1108b09db92aa2cd87a6e40ff940109b83696e4c180",
  "schemaObjectCount": 18879,
  "schemaSha256": "b0077e0c1162569fdbfb7a7e550ea3472c0783863e8c56789774a35b4adb780c",
  "cohortDefinitionVersion": 2
});
export const ownerMoneyPrivateCandidateProposals=Object.freeze([...ownerOpeningPrivateCandidateProposals,...[
  {
    "file": "planning/proposals/20270510170000_owner_money_workspace.sql",
    "sha256": "27f13864fc26c7c0b465ec4d8236b6781736804922592e07ff3a46893a72f6e4"
  },
  {
    "file": "planning/proposals/20270510180000_owner_money_history_options.sql",
    "sha256": "420f6f1c9fd03bd94a5c8bc37e99d61a6286eca4735a7a37908e1b0cff0d5037"
  },
  {
    "file": "planning/proposals/20270510190000_owner_return_review.sql",
    "sha256": "057239a38b3f7a727d8d2c1aaf960d082fd318b7cbd41cd1b41d16cf1ac73fca"
  }
].map(row=>Object.freeze(row))]);
