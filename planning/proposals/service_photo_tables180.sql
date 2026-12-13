-- One immutable reservation per capture. The client fixes the original SHA
-- before signing. Browser-selected filenames and storage URLs are never stored.
CREATE TABLE crest.service_photo_attempts (
  business_id uuid NOT NULL,
  id uuid PRIMARY KEY,
  dispatch_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  declared_type text NOT NULL CHECK(declared_type IN ('image/jpeg','image/png','image/heic')),
  byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 26214400),
  expected_sha256 text NOT NULL CHECK(expected_sha256 ~ '^[a-f0-9]{64}$'),
  captured_at timestamptz CHECK(isfinite(captured_at)),
  reserved_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(reserved_at)),
  recovery_epoch uuid NOT NULL,
  operation_id uuid NOT NULL,
  created_by uuid NOT NULL,
  UNIQUE(business_id,id),
  UNIQUE(business_id,id,declared_type,byte_size,expected_sha256),
  FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
  FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX service_photo_recent ON crest.service_photo_attempts(business_id,reserved_at DESC,id DESC);

-- Use the same exact metadata validation as the custody worker. The parent
-- and integrity check are distinct. Service evidence can never fulfill a handoff.
CREATE TABLE crest.service_photo_originals (
  LIKE crest.custody_photo_originals INCLUDING CONSTRAINTS,
  operation_id uuid NOT NULL,
  created_by uuid NOT NULL,
  PRIMARY KEY(business_id,photo_id),
  FOREIGN KEY(business_id,photo_id,detected_type,byte_size,sha256)
    REFERENCES crest.service_photo_attempts(business_id,id,declared_type,byte_size,expected_sha256),
  FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);

-- Revisions keep attribution as it was recorded, even across ownership
-- changes, later linking to work, corrections, archive and restoration.
CREATE TABLE crest.service_photo_revisions (
  business_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id uuid NOT NULL,
  revision integer NOT NULL CHECK(revision>0),
  previous_revision integer,
  state text NOT NULL CHECK(state IN ('pending','available','failed','quarantined','archived')),
  action text NOT NULL CHECK(action IN ('reserve','publish','fail','quarantine','edit','archive','restore')),
  category text NOT NULL CHECK(category IN ('condition','before','damage','during','after','problem')),
  caption text CHECK(length(caption)>=1 AND length(caption)<=500 AND caption=btrim(caption) AND caption !~ '[[:cntrl:]]'),
  lead_id uuid,
  family_id uuid,
  job_id uuid,
  job_vehicle_id uuid,
  vehicle_id uuid,
  job_wide boolean NOT NULL,
  reason text CHECK(length(reason)>=1 AND length(reason)<=600 AND reason=btrim(reason) AND reason !~ '[[:cntrl:]]'),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
  operation_id uuid NOT NULL,
  created_by uuid NOT NULL,
  UNIQUE(business_id,id),
  UNIQUE(business_id,photo_id,revision),
  UNIQUE(business_id,operation_id),
  CHECK(previous_revision IS NOT DISTINCT FROM nullif(revision-1,0)),
  CHECK((revision=1)=(action='reserve') AND (state='pending')=(action='reserve')),
  CHECK((state='available')=(action IN ('publish','edit','restore'))),
  CHECK((state='failed')=(action='fail') AND (state='quarantined')=(action='quarantine')),
  CHECK((state='archived')=(action='archive')),
  CHECK((action IN ('reserve','publish'))=(reason IS NULL)),
  CHECK(num_nonnulls(lead_id,family_id,job_id)>0),
  CHECK((job_vehicle_id IS NULL)=(vehicle_id IS NULL)),
  CHECK((job_id IS NULL AND NOT job_wide AND job_vehicle_id IS NULL)
     OR (job_id IS NOT NULL AND job_wide=(job_vehicle_id IS NULL))),
  FOREIGN KEY(business_id,photo_id) REFERENCES crest.service_photo_attempts(business_id,id),
  FOREIGN KEY(business_id,photo_id,previous_revision) REFERENCES crest.service_photo_revisions(business_id,photo_id,revision),
  FOREIGN KEY(business_id,lead_id) REFERENCES crest.leads(business_id,id),
  FOREIGN KEY(business_id,family_id) REFERENCES crest.quote_families(business_id,id),
  FOREIGN KEY(business_id,job_id) REFERENCES crest.jobs(business_id,id),
  FOREIGN KEY(business_id,job_vehicle_id,job_id,vehicle_id) REFERENCES crest.job_vehicles(business_id,id,job_id,vehicle_id),
  FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX service_photo_job ON crest.service_photo_revisions(business_id,job_id,photo_id) WHERE job_id IS NOT NULL;
CREATE INDEX service_photo_lead ON crest.service_photo_revisions(business_id,lead_id,photo_id) WHERE lead_id IS NOT NULL;
CREATE INDEX service_photo_quote ON crest.service_photo_revisions(business_id,family_id,photo_id) WHERE family_id IS NOT NULL;
CREATE INDEX service_photo_vehicle ON crest.service_photo_revisions(business_id,vehicle_id,photo_id) WHERE vehicle_id IS NOT NULL;
CREATE INDEX service_photo_attention ON crest.service_photo_revisions(business_id,photo_id)
  WHERE state IN ('pending','failed','quarantined');

-- Narrow lookup only. The booking owner already reads the related job/quote.
GRANT SELECT(business_id,id,customer_id,label) ON crest.leads TO crest_booking_owner;
CREATE POLICY service_photo_lead ON crest.leads FOR SELECT TO crest_booking_owner
  USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
