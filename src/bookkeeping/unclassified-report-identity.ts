// Exact protected reader identities for the held176 report protocol.
export const unclassifiedReportRoutineIdentities=Object.freeze([
 {
  "signature": "crest_commands.read_unclassified_report_history176()",
  "name": "read_unclassified_report_history176",
  "owner": "crest_auth_reader",
  "securityDefiner": true,
  "executePreview": false,
  "volatility": "s",
  "settings": [
   "search_path=pg_catalog, pg_temp",
   "row_security=on"
  ],
  "sourceSha256": "de42a7c5c67c8ed611c6362f6fb7737684a08dd93c331f7d8712a92b25cf8761",
  "schema": "crest_commands"
 },
 {
  "signature": "crest_private.unclassified_report_context176(uuid,date,text)",
  "name": "unclassified_report_context176",
  "owner": "crest_schema_owner",
  "securityDefiner": false,
  "executePreview": false,
  "volatility": "s",
  "settings": [
   "search_path=pg_catalog, pg_temp",
   "row_security=on"
  ],
  "sourceSha256": "1cbb6d23252edc46591aa44c1c9b3af60495cbe908912eb8de477863243e3257",
  "schema": "crest_private"
 },
 {
  "signature": "crest_private.fictional_journal_body_v21(uuid,date,uuid,uuid,integer,text)",
  "name": "fictional_journal_body_v21",
  "owner": "crest_schema_owner",
  "securityDefiner": false,
  "executePreview": false,
  "volatility": "s",
  "settings": [
   "search_path=pg_catalog, pg_temp",
   "row_security=on"
  ],
  "sourceSha256": "dfc7cda5e32cb233869abf305bc396e438e23cdbb7ac45d0f1574a9bf747acd2",
  "schema": "crest_private"
 },
 {
  "signature": "crest_commands.read_fictional_trial_balance_v16(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,date)",
  "name": "read_fictional_trial_balance_v16",
  "owner": "crest_finance_account_owner",
  "securityDefiner": true,
  "executePreview": true,
  "volatility": "v",
  "settings": [
   "search_path=pg_catalog, pg_temp",
   "row_security=on"
  ],
  "sourceSha256": "1c1c6d656d9533fd166d3e35951bb1ee0ada2af169854264fce6e9c7d08a7b4b",
  "schema": "crest_commands"
 },
 {
  "signature": "crest_commands.read_fictional_recorded_income_statement_v7(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,date,date)",
  "name": "read_fictional_recorded_income_statement_v7",
  "owner": "crest_finance_account_owner",
  "securityDefiner": true,
  "executePreview": true,
  "volatility": "v",
  "settings": [
   "search_path=pg_catalog, pg_temp",
   "row_security=on"
  ],
  "sourceSha256": "77730cc35126f8ecf106b2a82a45f92062408e8ff45f84f1a6a2fac2a61e6838",
  "schema": "crest_commands"
 },
 {
  "signature": "crest_commands.read_fictional_journal_v21(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,date,uuid,uuid,integer,text)",
  "name": "read_fictional_journal_v21",
  "owner": "crest_finance_account_owner",
  "securityDefiner": true,
  "executePreview": true,
  "volatility": "v",
  "settings": [
   "search_path=pg_catalog, pg_temp",
   "row_security=on"
  ],
  "sourceSha256": "a9284c2899a9caf51e6f1ec6f97dbfc7294d693c60450166098520e656c2b10f",
  "schema": "crest_commands"
 }
].map(row=>Object.freeze(row)));
