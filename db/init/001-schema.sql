CREATE TABLE quality_batches (
  row_number integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  production_volume integer NOT NULL,
  production_cost numeric NOT NULL,
  supplier_quality numeric NOT NULL,
  delivery_delay integer NOT NULL,
  defect_rate numeric NOT NULL,
  quality_score numeric NOT NULL,
  maintenance_hours integer NOT NULL,
  downtime_percentage numeric NOT NULL,
  inventory_turnover numeric NOT NULL,
  stockout_rate numeric NOT NULL,
  worker_productivity numeric NOT NULL,
  safety_incidents integer NOT NULL,
  energy_consumption numeric NOT NULL,
  energy_efficiency numeric NOT NULL,
  additive_process_time numeric NOT NULL,
  additive_material_cost numeric NOT NULL,
  defect_status integer NOT NULL CHECK (defect_status IN (0, 1))
);

CREATE SCHEMA capa;
REVOKE ALL ON SCHEMA capa FROM PUBLIC;
CREATE TABLE capa.corrective_actions (
  row_number integer PRIMARY KEY REFERENCES quality_batches (row_number),
  problem text NOT NULL CHECK (btrim(problem) <> ''),
  cause text NOT NULL CHECK (btrim(cause) <> ''),
  action text NOT NULL CHECK (btrim(action) <> '')
);

CREATE VIEW batch_quality AS
SELECT 'PQ-' || lpad(row_number::text, greatest(4, length(row_number::text)), '0') AS batch_id,
       defect_rate, quality_score, defect_status
FROM quality_batches;
GRANT SELECT ON batch_quality TO app_readonly;
