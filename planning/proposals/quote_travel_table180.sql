-- BR04.2. Each decision describes ONE shared trip against ONE immutable
-- commercial snapshot. No price, mileage or financial mutation is authorized.
CREATE TABLE crest.quote_travel_decisions (
 business_id uuid NOT NULL,
 family_id uuid NOT NULL,
 revision_id uuid NOT NULL,
 revision integer NOT NULL CHECK(revision>0),
 previous_revision integer,
 content_version bigint NOT NULL CHECK(content_version>0),
 content_hash text NOT NULL CHECK(content_hash~'^[0-9a-f]{64}$'),
 destination text NOT NULL CHECK(char_length(destination) BETWEEN 1 AND 4000),
 origin_text text,
 estimate_source text,
 departure_assumption text,
 one_way_seconds integer CHECK(one_way_seconds>=0 AND one_way_seconds%60=0),
 round_trip_seconds integer CHECK(round_trip_seconds>=0 AND round_trip_seconds%60=0),
 one_way_hundredths integer CHECK(one_way_hundredths>=0),
 round_trip_hundredths integer CHECK(round_trip_hundredths>=0),
 reviewed_long_drive boolean NOT NULL CHECK(reviewed_long_drive=coalesce(one_way_seconds>2100,false)),
 treatment text NOT NULL CHECK(treatment IN ('included','waived','explicit','embedded')),
 stable_line_key uuid,
 line_description text,
 line_gross_cents bigint,
 amount_cents bigint NOT NULL CHECK(amount_cents>=0),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 PRIMARY KEY(business_id,revision_id,revision),
 UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,family_id,revision_id) REFERENCES crest.quote_revisions(business_id,family_id,id),
 FOREIGN KEY(business_id,revision_id,stable_line_key) REFERENCES crest.quote_items(business_id,revision_id,stable_line_key),
 FOREIGN KEY(business_id,revision_id,previous_revision) REFERENCES crest.quote_travel_decisions(business_id,revision_id,revision),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(previous_revision IS NOT DISTINCT FROM CASE WHEN revision>1 THEN revision-1 END),
 CHECK(round_trip_seconds>=one_way_seconds AND round_trip_hundredths>=one_way_hundredths),
 CHECK(CASE WHEN num_nonnulls(one_way_seconds,round_trip_seconds,one_way_hundredths,round_trip_hundredths)>0
       THEN num_nonnulls(origin_text,estimate_source,departure_assumption)=3
       ELSE num_nonnulls(origin_text,estimate_source,departure_assumption)=0 END),
 CHECK(CASE WHEN treatment IN ('included','waived') THEN
   num_nonnulls(stable_line_key,line_description,line_gross_cents)=0 AND amount_cents=0
  ELSE num_nonnulls(stable_line_key,line_description,line_gross_cents)=3
    AND amount_cents BETWEEN 1 AND line_gross_cents AND (treatment<>'explicit' OR amount_cents=line_gross_cents) END)
);
