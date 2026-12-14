BEGIN;
CREATE SCHEMA IF NOT EXISTS supplier;
REVOKE ALL ON SCHEMA supplier FROM PUBLIC;
CREATE TABLE IF NOT EXISTS supplier.improvement_requests (
  row_number integer PRIMARY KEY REFERENCES public.quality_batches (row_number),
  request_text text NOT NULL CHECK (request_text ~ '[^[:space:]]')
);
COMMIT;
