-- HELD closed backup-reader visibility for retained opening/statement sources.
-- No login, membership, write or executable routine privilege is added.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.opening_journal_approvals,crest.opening_cutovers,
 crest.opening_posted_components,crest.opening_receivable_origins,
 crest.statement_reconciliations,crest.statement_reconciliation_allocations,
 crest.statement_reconciliation_opening_allocations TO crest_backup_reader;
RESET ROLE;
