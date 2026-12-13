-- Commissioning & incident response only. No login or role membership is
-- provisioned here. The temporary installer must be independently authorized
-- to SET the existing schema owner. Definers called by web/worker identities
-- cannot use these policies. FORCE RLS, version, audit and root triggers stay on.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY access_control_read180 ON crest_private.actors FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest_private.actors FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_rotation180 ON crest_private.actors FOR UPDATE TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET')) WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest.businesses FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest.businesses FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_rotation180 ON crest.businesses FOR UPDATE TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET')) WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest.memberships FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest.memberships FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest_private.business_recovery_authorities FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest_private.business_recovery_authorities FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest_private.app_sessions FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest_private.identity_events FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest_private.identity_events FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
-- PostgreSQL also checks the UPDATE policy for SELECT ... FOR SHARE.
CREATE POLICY access_control_membership_lock180 ON crest.memberships FOR UPDATE TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET')) WITH CHECK (false);
-- The initial evidence anchor has no posting permissions, balances, tax
-- choice, close period or activation effect.
CREATE POLICY access_control_anchor180 ON crest_private.finance_controls FOR INSERT TO crest_schema_owner
 WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET') AND origin='system');
SET LOCAL ROLE crest_auth_reader;
GRANT EXECUTE ON FUNCTION crest_commands.provider_session_is_live(uuid,uuid) TO crest_schema_owner;
SET LOCAL ROLE crest_command_owner;
GRANT EXECUTE ON FUNCTION crest_commands.revoke_app_session(bytea,uuid) TO crest_schema_owner;
RESET ROLE;
