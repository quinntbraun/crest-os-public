-- Both transfer legs and ordinary movements are evidence for event verification.
-- The two filtered unique indexes enforce different rules. Neither can answer
-- a lookup across both kinds of movement. Keep those constraints unchanged.
SET LOCAL ROLE crest_schema_owner;
CREATE INDEX money_movement_event_lookup ON crest.money_movements(business_id,event_id);
RESET ROLE;
