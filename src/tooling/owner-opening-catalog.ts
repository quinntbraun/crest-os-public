// Separately held20-proposal catalog. Normal recovery remains closed.
// Cohort v2 digest is SHA256 of JSON.stringify([{file,sha256},...]) in order.
export const ownerOpeningPrivateCandidateCatalog=Object.freeze({
  "profile": "crest.private-owner-opening-instance-candidate.v1",
  "sourceSchemaVersion": 150,
  "registered": false,
  "sourceCount": 232,
  "baseMigrationRegistrySha256": "508d3610efc686e9d5a9589c82f1c52e16a1f2d6e754561773b5c5027fb1738d",
  "baseMigrationSha256": "1cfc3bca9c7fe919eb89ad4cd41aedaf8ca4b2b5170c80816f9aabcc9fa44a87",
  "migrationIdentitySha256": "c8b00f341b7a998f4a5929e8e126557be902f3f2559e303471ffcff28a154701",
  "cohortDefinitionSha256": "abbae9fd5439645d6fb4b1b07dd30305944d024a269a8e51fc4ac9286cddb248",
  "routineCount": 1634,
  "routineSha256": "441f325ce1af61f37b6a6a52a7a78d204b8b11fb2cd343033496eefa9393c967",
  "schemaObjectCount": 18879,
  "schemaSha256": "b0077e0c1162569fdbfb7a7e550ea3472c0783863e8c56789774a35b4adb780c",
  "cohortDefinitionVersion": 2
});
export const ownerOpeningPrivateCandidateProposals=Object.freeze([
  {
    "file": "planning/proposals/20270508170000_owner_custody_source_storage.sql",
    "sha256": "74a2561881265fdedd25355a7c247efee36d1292135096a62e5b4a543601c8e2"
  },
  {
    "file": "planning/proposals/20270508180000_owner_custody_receipts.sql",
    "sha256": "2bd7726fcccbc95df8eeaa61335cc220e69fb0cfa135398a17e8c7da4f337607"
  },
  {
    "file": "planning/proposals/20270508190000_owner_custody_receipt_fees.sql",
    "sha256": "6ca33c4c69f7aa3d6034014b024a4fc70e47d7bcefbb3a22de06f9b21bf36a11"
  },
  {
    "file": "planning/proposals/20270508200000_owner_custody_expenses.sql",
    "sha256": "5599b6c666c40a37becf3d79f63a7c2932564ea514b253d2aaa2a6577bd2fce3"
  },
  {
    "file": "planning/proposals/20270508210000_owner_mixed_funding.sql",
    "sha256": "37443fb6e69a83848718e8b4cb49eb70942d35acf8c0da53a4fddef85dc0e675"
  },
  {
    "file": "planning/proposals/20270508220000_owner_reimbursements.sql",
    "sha256": "48a27636d8a2158c9d668b10f1722ad31c03f188bc948aa40c572d74072372aa"
  },
  {
    "file": "planning/proposals/20270508230000_owner_capital_returns.sql",
    "sha256": "2dafc7424e3a44f9cfa6c33e48dcc2905478c5385f040d2231de6ce6db4c1ba8"
  },
  {
    "file": "planning/proposals/20270509000000_owner_custody_source_vocabulary.sql",
    "sha256": "1aa3eec9caf0a7d65600ede8beb764c4e0dacfe45cc642f1e83c20458882f9c0"
  },
  {
    "file": "planning/proposals/20270509170000_owner_contribution_movements.sql",
    "sha256": "671acfbd05c8222aa96b97c37e3825f7594566af4b66a955071727dfe99031ef"
  },
  {
    "file": "planning/proposals/20270509180000_owner_funding_conversion.sql",
    "sha256": "96c5f1c57a1a6f884edf1fcef32ea802afe27a5c2f8e18255c1d4f4023175e19"
  },
  {
    "file": "planning/proposals/20270509190000_owner_funding_restoration.sql",
    "sha256": "9ca6561ea78e59b734bbece11381491cc49f00ed379fc91f840e076f894c9d76"
  },
  {
    "file": "planning/proposals/20270509200000_owner_funding_retirement.sql",
    "sha256": "11fc20c22b9033e964cb4bcd69253c8a1e078e576a8bc6b1c6bf125ddb1a2ccf"
  },
  {
    "file": "planning/proposals/20270509210000_owner_funding_source_vocabulary.sql",
    "sha256": "5b1213a34587462a4436aa5acacda4dfd0109fea8a732403bacb17717b2a6e1e"
  },
  {
    "file": "planning/proposals/20270509220000_owner_custody_range_movements.sql",
    "sha256": "97b3ab740a2d95ea7cc628526a6dea3fa0660aa2323dc37c798fbd1193f35a7d"
  },
  {
    "file": "planning/proposals/20270509230000_recorded_financial_periods.sql",
    "sha256": "02c9bd2d5edb44c5f12428d4ba89fb24e69085514490a50637ff31ac1bea391b"
  },
  {
    "file": "planning/proposals/20270510000000_owner_capital_return_reversals.sql",
    "sha256": "9a55007d3719f5cc565ecc28bb5ac5ef364f65ad2968a5d49b4eddf569facd10"
  },
  {
    "file": "planning/proposals/20270510010000_owner_return_source_vocabulary.sql",
    "sha256": "d7fe619b217120225c940ac8244bb9e99123293214636d62d6fbbe3fcfd4d487"
  },
  {
    "file": "planning/proposals/20270510020000_opening_owner_obligation_adoption.sql",
    "sha256": "f03ae8880f2d4db4c4e66e78439eac38097c69e5601b0c80682e60225df65006"
  },
  {
    "file": "planning/proposals/20270510030000_opening_owner_funding_correction.sql",
    "sha256": "5a1d45f82cef3e45fbe50bcd9e50aadd868b9b6c379b299b92b5adaa8111c81f"
  },
  {
    "file": "planning/proposals/20270510040000_opening_owner_source_vocabulary.sql",
    "sha256": "6bf8b95531c4bffd371497ae4280810d3b4c33a23867d1916199d30a3a64eaa2"
  }
].map(row=>Object.freeze(row)));
