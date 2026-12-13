-- Setup is a history, never an in-place rewrite of customer-facing copy.
-- Money instruments and tax/account decisions remain separate versioned sources.
CREATE TABLE crest.owner_preferences (
 business_id uuid NOT NULL REFERENCES crest.businesses(id),
 revision integer NOT NULL CHECK(revision>0),
 previous_revision integer,
 business_version bigint NOT NULL CHECK(business_version>0),
 legal_name text NOT NULL,
 timezone text NOT NULL,
 preferences jsonb NOT NULL CHECK(jsonb_typeof(preferences)='object' AND octet_length(preferences::text)<=32768),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 500),
 effective_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(effective_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 PRIMARY KEY(business_id,revision),
 UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,previous_revision) REFERENCES crest.owner_preferences(business_id,revision),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(previous_revision IS NOT DISTINCT FROM CASE WHEN revision>1 THEN revision-1 END)
);
GRANT SELECT(business_id,preferences,revision,effective_at) ON crest.owner_preferences TO crest_booking_integrity_owner;
CREATE POLICY preference_copy_integrity180 ON crest.owner_preferences FOR SELECT TO crest_booking_integrity_owner USING (true);
