// Exact held package. Registration and production acceptance remain separate.
export const openingBalanceDetailsParts=Object.freeze([
 '20270219180000_opening_balance_details_storage.sql',
 '20270220180000_opening_balance_details_integrity.sql',
 '20270221180000_opening_balance_details_validation.sql',
 '20270222180000_opening_balance_details_context.sql',
 '20270223180000_opening_balance_details_commands.sql',
 '20270224180000_opening_balance_details_export.sql',
 '20270225180000_opening_balance_details_recovery_read.sql',
 '20270226180000_opening_balance_details_workspace_source.sql',
 '20270227180000_opening_balance_details_workspace_jobs.sql',
].map(name=>'planning/proposals/'+name));
