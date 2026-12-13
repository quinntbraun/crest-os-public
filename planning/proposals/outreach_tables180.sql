-- Scheduling and departure drafts are children of the original authenticated
-- transaction. A review resume keeps the same primary review request. No
-- branch dispatches an external message or claims delivery.
CREATE TABLE crest.outreach_drafts (
 business_id uuid NOT NULL,
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 job_id uuid NOT NULL,
 customer_id uuid NOT NULL,
 customer_version bigint NOT NULL CHECK(customer_version>0),
 sequence integer NOT NULL CHECK(sequence>0),
 purpose text NOT NULL CHECK(purpose IN ('appointment','arrival','pickup','return','review')),
 trigger_kind text NOT NULL CHECK(trigger_kind IN ('automatic','owner')),
 appointment_id uuid,
 job_event_id uuid,
 leg_id uuid,
 request_id uuid,
 profile_revision integer,
 template text NOT NULL CHECK(length(template) BETWEEN 1 AND 1200),
 recipient jsonb,
 message_body text CHECK(length(message_body) BETWEEN 1 AND 30000),
 suppression text CHECK(suppression IN ('opt_out','no_contact','archived','too_long')),
 eta_at timestamptz CHECK(isfinite(eta_at)),
 reason text CHECK(length(reason) BETWEEN 1 AND 1000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 UNIQUE(business_id,id,job_id),
 UNIQUE(business_id,job_id,sequence),
 UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,job_id,customer_id) REFERENCES crest.jobs(business_id,id,customer_id),
 FOREIGN KEY(business_id,appointment_id,job_id) REFERENCES crest.appointments(business_id,id,job_id),
 FOREIGN KEY(business_id,job_event_id) REFERENCES crest.job_events(business_id,id),
 FOREIGN KEY(business_id,leg_id) REFERENCES crest.travel_legs(business_id,id),
 FOREIGN KEY(business_id,request_id,job_id) REFERENCES crest.review_requests(business_id,id,job_id),
 FOREIGN KEY(business_id,profile_revision) REFERENCES crest.owner_preferences(business_id,revision),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK((purpose='review')=(request_id IS NOT NULL) AND (purpose='review')=(appointment_id IS NULL)),
 CHECK((purpose='appointment')=(job_event_id IS NOT NULL)),
 CHECK((purpose IN ('arrival','pickup','return'))=(leg_id IS NOT NULL) AND (eta_at IS NULL OR leg_id IS NOT NULL)),
 CHECK((trigger_kind='owner')=(reason IS NOT NULL) AND (purpose<>'review' OR trigger_kind='owner')),
 CHECK((suppression IS NULL)=(recipient IS NOT NULL) AND (suppression IS NULL)=(message_body IS NOT NULL)),
 CHECK(recipient IS NULL OR (jsonb_typeof(recipient)='object' AND recipient?&ARRAY['kind','value']
   AND recipient-ARRAY['kind','value']='{}'::jsonb AND recipient->>'kind' IN ('phone','email')
   AND jsonb_typeof(recipient->'value')='string' AND length(recipient->>'value') BETWEEN 1 AND 512))
);
CREATE UNIQUE INDEX outreach_one_automatic_event ON crest.outreach_drafts(business_id,job_event_id)
 WHERE trigger_kind='automatic' AND job_event_id IS NOT NULL;
CREATE UNIQUE INDEX outreach_one_automatic_trip ON crest.outreach_drafts(business_id,leg_id)
 WHERE trigger_kind='automatic' AND leg_id IS NOT NULL;
CREATE INDEX outreach_time ON crest.outreach_drafts(business_id,customer_id,recorded_at DESC,id DESC);
CREATE INDEX outreach_request ON crest.outreach_drafts(business_id,request_id,sequence DESC) WHERE request_id IS NOT NULL;

-- A native handoff is a request to open an app. The separate owner-confirmed
-- event is the only way a draft can acquire a sent status. Primary completion
-- messages keep using the original, independently guarded message_events.
CREATE TABLE crest.outreach_events (
 business_id uuid NOT NULL,
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 job_id uuid NOT NULL,
 draft_id uuid,
 primary_message_id uuid,
 sequence integer NOT NULL CHECK(sequence>0),
 action text NOT NULL CHECK(action IN ('launch','opened','owner_confirmed_sent','failed','skipped')),
 reason text CHECK(length(reason) BETWEEN 1 AND 1000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 UNIQUE(business_id,operation_id),
 UNIQUE NULLS NOT DISTINCT(business_id,draft_id,primary_message_id,sequence),
 FOREIGN KEY(business_id,draft_id,job_id) REFERENCES crest.outreach_drafts(business_id,id,job_id),
 FOREIGN KEY(business_id,primary_message_id,job_id) REFERENCES crest.messages(business_id,id,job_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(num_nonnulls(draft_id,primary_message_id)=1 AND (primary_message_id IS NULL OR action='launch')),
 CHECK(action NOT IN ('failed','skipped') OR reason IS NOT NULL)
);

CREATE TABLE crest.review_observations (
 business_id uuid NOT NULL,
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 job_id uuid NOT NULL,
 request_id uuid NOT NULL,
 revision integer NOT NULL CHECK(revision>0),
 received boolean NOT NULL,
 rating smallint CHECK(rating BETWEEN 1 AND 5),
 reason text NOT NULL CHECK(length(reason) BETWEEN 1 AND 1000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 UNIQUE(business_id,operation_id),
 UNIQUE(business_id,job_id,revision),
 FOREIGN KEY(business_id,request_id,job_id) REFERENCES crest.review_requests(business_id,id,job_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(received OR rating IS NULL),
 CHECK(received OR revision>1)
);
