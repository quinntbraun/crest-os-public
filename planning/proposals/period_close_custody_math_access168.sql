-- Pure nested helper calls run as the accounting owner, not an administrator.
-- No normal runtime role receives EXECUTE.
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_private.period_close_custody_object_v168(jsonb,text[]),crest_private.period_close_custody_evidence_v168(jsonb) TO crest_finance_account_owner;
RESET ROLE;
