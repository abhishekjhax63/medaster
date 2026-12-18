CREATE EXTENSION IF NOT EXISTS postgis;

CREATE INDEX "Hospital_location_geography_gix"
ON "Hospital"
USING GIST ((ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)::geography));

CREATE INDEX "BloodBank_location_geography_gix"
ON "BloodBank"
USING GIST ((ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)::geography));
