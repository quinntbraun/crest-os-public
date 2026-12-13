-- HELD read visibility for the existing closed backup reader. No login,
-- membership, write, sequence or routine execution privilege is added.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.opening_balance_details_origins,crest.opening_balance_details_items,
 crest.opening_balance_details_schedule_revisions,crest.opening_balance_details_item_revisions TO crest_backup_reader;
RESET ROLE;
