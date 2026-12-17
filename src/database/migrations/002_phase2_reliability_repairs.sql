-- Smart Farming Intelligence Database Schema
-- Migration 002: Phase 2 PostgreSQL reliability repairs
-- Safely idempotent for both fresh installations and pre-existing databases.

-- ============================================================================
-- 1. ENSURE UPDATED_AT TRIGGER FUNCTION EXISTS
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 2. REPAIR prediction_results PARTIAL INDEX ON EXISTING DATABASES
-- ============================================================================

DO $$
DECLARE
    v_indexdef TEXT;
BEGIN
    SELECT indexdef
    INTO v_indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'prediction_results'
      AND indexname = 'idx_prediction_results_valid';

    IF v_indexdef IS NULL THEN
        CREATE INDEX idx_prediction_results_valid
            ON prediction_results(valid_until);
    ELSIF v_indexdef ~* 'WHERE' THEN
        DROP INDEX IF EXISTS public.idx_prediction_results_valid;
        CREATE INDEX idx_prediction_results_valid
            ON prediction_results(valid_until);
    END IF;
END $$;

-- ============================================================================
-- 3. CONVERT farm_profiles JSON TEXT COLUMNS TO JSONB (PRESERVING LEGACY STRINGS)
-- ============================================================================

CREATE OR REPLACE FUNCTION _phase2_safe_text_to_jsonb(input_text TEXT)
RETURNS JSONB AS $$
DECLARE
    v_trimmed TEXT;
BEGIN
    IF input_text IS NULL THEN
        RETURN NULL;
    END IF;

    v_trimmed := btrim(input_text);
    IF v_trimmed = '' THEN
        RETURN NULL;
    END IF;

    IF v_trimmed = 'null' THEN
        RETURN 'null'::jsonb;
    END IF;

    IF (left(v_trimmed, 1) = '{' AND right(v_trimmed, 1) = '}')
       OR (left(v_trimmed, 1) = '[' AND right(v_trimmed, 1) = ']')
       OR (left(v_trimmed, 1) = '"' AND right(v_trimmed, 1) = '"') THEN
        BEGIN
            RETURN v_trimmed::jsonb;
        EXCEPTION WHEN data_exception THEN
            RETURN to_jsonb(v_trimmed);
        END;
    END IF;

    -- Preserve all legacy plain-text strings, including numeric-looking ('123', '45.6')
    -- and boolean-looking ('true', 'false') VARCHAR values, as JSONB strings.
    RETURN to_jsonb(v_trimmed);
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    v_col TEXT;
    v_data_type TEXT;
BEGIN
    FOREACH v_col IN ARRAY ARRAY['soil_type', 'irrigation_type', 'technology_level'] LOOP
        SELECT data_type
        INTO v_data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'farm_profiles'
          AND column_name = v_col;

        IF v_data_type IS NOT NULL AND v_data_type <> 'jsonb' THEN
            EXECUTE format(
                'ALTER TABLE public.farm_profiles ALTER COLUMN %I TYPE JSONB USING _phase2_safe_text_to_jsonb(%I::text)',
                v_col,
                v_col
            );
        END IF;
    END LOOP;
END $$;

DROP FUNCTION IF EXISTS _phase2_safe_text_to_jsonb(TEXT);

-- ============================================================================
-- 4. REPAIR iot_devices CHECK CONSTRAINTS AGAINST APPLICATION TYPES
-- ============================================================================

DO $$
DECLARE
    v_con RECORD;
    v_expected_device_types TEXT := $ct$CHECK (device_type IN ('SOIL_MOISTURE', 'TEMPERATURE', 'HUMIDITY', 'PH_SENSOR', 'LIGHT_SENSOR', 'WEATHER_STATION', 'SOIL_MOISTURE_SENSOR', 'TEMPERATURE_SENSOR', 'HUMIDITY_SENSOR', 'NUTRIENT_SENSOR', 'CAMERA', 'IRRIGATION_CONTROLLER', 'PEST_TRAP', 'WATER_LEVEL_SENSOR', 'PH', 'NITROGEN', 'PHOSPHORUS', 'POTASSIUM', 'LIGHT', 'PRESSURE', 'WIND_SPEED', 'RAINFALL', 'FLOW_RATE'))$ct$;
    v_expected_statuses TEXT := $cs$CHECK (status IN ('ACTIVE', 'INACTIVE', 'ONLINE', 'OFFLINE', 'MAINTENANCE', 'ERROR', 'CALIBRATING'))$cs$;
    v_has_device_type_check BOOLEAN := false;
    v_has_status_check BOOLEAN := false;
BEGIN
    -- Inspect existing device_type CHECK constraints
    FOR v_con IN
        SELECT conname, pg_get_constraintdef(oid) AS condef
        FROM pg_constraint
        WHERE conrelid = 'public.iot_devices'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ~* '\ydevice_type\y'
    LOOP
        IF v_con.conname = 'iot_devices_device_type_check'
           AND v_con.condef LIKE '%WATER_LEVEL_SENSOR%'
           AND v_con.condef LIKE '%FLOW_RATE%' THEN
            v_has_device_type_check := true;
        ELSE
            EXECUTE format('ALTER TABLE public.iot_devices DROP CONSTRAINT IF EXISTS %I', v_con.conname);
        END IF;
    END LOOP;

    IF NOT v_has_device_type_check THEN
        EXECUTE format('ALTER TABLE public.iot_devices ADD CONSTRAINT iot_devices_device_type_check %s', v_expected_device_types);
    END IF;

    -- Inspect existing status CHECK constraints
    FOR v_con IN
        SELECT conname, pg_get_constraintdef(oid) AS condef
        FROM pg_constraint
        WHERE conrelid = 'public.iot_devices'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ~* '\ystatus\y'
    LOOP
        IF v_con.conname = 'iot_devices_status_check'
           AND v_con.condef LIKE '%CALIBRATING%'
           AND v_con.condef LIKE '%ONLINE%' THEN
            v_has_status_check := true;
        ELSE
            EXECUTE format('ALTER TABLE public.iot_devices DROP CONSTRAINT IF EXISTS %I', v_con.conname);
        END IF;
    END LOOP;

    IF NOT v_has_status_check THEN
        EXECUTE format('ALTER TABLE public.iot_devices ADD CONSTRAINT iot_devices_status_check %s', v_expected_statuses);
    END IF;
END $$;

-- ============================================================================
-- 5. REPAIR sensor_readings UNIQUENESS (ON CONFLICT) AND PARTITIONS
-- ============================================================================

-- Inspect for conflicting duplicate (reading_id, timestamp) rows BEFORE adding UNIQUE constraint.
-- Never discard potentially different measurements via ctid ordering; fail loudly so an operator can reconcile.
-- Only strictly identical duplicate measurement tuples are collapsed if present.
DO $$
DECLARE
    v_conflict_count INTEGER := 0;
    v_sample_reading TEXT;
    v_sample_ts TIMESTAMPTZ;
    v_has_matching_unique BOOLEAN := false;
    v_existing_def TEXT;
BEGIN
    SELECT COUNT(*), MIN(a.reading_id), MIN(a.timestamp)
    INTO v_conflict_count, v_sample_reading, v_sample_ts
    FROM public.sensor_readings a
    JOIN public.sensor_readings b
      ON a.reading_id = b.reading_id
     AND a.timestamp = b.timestamp
     AND a.ctid < b.ctid
    WHERE a.device_id IS DISTINCT FROM b.device_id
       OR a.temperature IS DISTINCT FROM b.temperature
       OR a.humidity IS DISTINCT FROM b.humidity
       OR a.soil_moisture IS DISTINCT FROM b.soil_moisture
       OR a.soil_ph IS DISTINCT FROM b.soil_ph
       OR a.light_intensity IS DISTINCT FROM b.light_intensity
       OR a.wind_speed IS DISTINCT FROM b.wind_speed
       OR a.rainfall IS DISTINCT FROM b.rainfall
       OR a.quality_score IS DISTINCT FROM b.quality_score
       OR a.calibration_status IS DISTINCT FROM b.calibration_status;

    IF v_conflict_count > 0 THEN
        RAISE EXCEPTION
            'Cannot add unique constraint uq_sensor_readings_reading_id_timestamp: detected % conflicting duplicate (reading_id, timestamp) pair(s) in sensor_readings (sample reading_id=%, timestamp=%). Preserve and reconcile conflicting sensor measurements manually before re-running migration 002.',
            v_conflict_count, v_sample_reading, v_sample_ts;
    END IF;

    -- Safe cleanup only for exact measurement duplicates (all measurement fields identical)
    DELETE FROM public.sensor_readings a
    USING public.sensor_readings b
    WHERE a.reading_id = b.reading_id
      AND a.timestamp = b.timestamp
      AND a.ctid < b.ctid
      AND a.device_id IS NOT DISTINCT FROM b.device_id
      AND a.temperature IS NOT DISTINCT FROM b.temperature
      AND a.humidity IS NOT DISTINCT FROM b.humidity
      AND a.soil_moisture IS NOT DISTINCT FROM b.soil_moisture
      AND a.soil_ph IS NOT DISTINCT FROM b.soil_ph
      AND a.light_intensity IS NOT DISTINCT FROM b.light_intensity
      AND a.wind_speed IS NOT DISTINCT FROM b.wind_speed
      AND a.rainfall IS NOT DISTINCT FROM b.rainfall
      AND a.quality_score IS NOT DISTINCT FROM b.quality_score
      AND a.calibration_status IS NOT DISTINCT FROM b.calibration_status;

    SELECT EXISTS (
        SELECT 1
        FROM pg_constraint c
        WHERE c.conrelid = 'public.sensor_readings'::regclass
          AND c.contype IN ('u', 'p')
          AND pg_get_constraintdef(c.oid) ~* '^\s*(UNIQUE|PRIMARY KEY)\s*\(\s*reading_id\s*,\s*"?timestamp"?\s*\)\s*$'
    ) INTO v_has_matching_unique;

    IF NOT v_has_matching_unique THEN
        SELECT pg_get_constraintdef(oid)
        INTO v_existing_def
        FROM pg_constraint
        WHERE conrelid = 'public.sensor_readings'::regclass
          AND conname = 'uq_sensor_readings_reading_id_timestamp';

        IF v_existing_def IS NOT NULL THEN
            ALTER TABLE public.sensor_readings DROP CONSTRAINT uq_sensor_readings_reading_id_timestamp;
        END IF;

        ALTER TABLE public.sensor_readings
            ADD CONSTRAINT uq_sensor_readings_reading_id_timestamp UNIQUE (reading_id, timestamp);
    END IF;
END $$;

-- Documented & transaction-safe partition maintenance helper for sensor_readings:
-- 1. If a range partition already covers [month_start, month_end), returns SKIPPED_OVERLAP.
-- 2. If a DEFAULT partition holds rows inside [month_start, month_end):
--      - When p_move_default_rows = false: raises an actionable error (never fails silently or drops rows).
--      - When p_move_default_rows = true: moves matching rows atomically via a temp staging table,
--        creates the monthly partition, re-inserts every moved row, and asserts zero row loss.
CREATE OR REPLACE FUNCTION public.maintain_sensor_readings_partition(
    p_month_start TIMESTAMPTZ,
    p_move_default_rows BOOLEAN DEFAULT false
)
RETURNS TABLE(partition_name TEXT, action TEXT, moved_rows INTEGER) AS $$
DECLARE
    v_start TIMESTAMPTZ := date_trunc('month', p_month_start);
    v_end TIMESTAMPTZ := v_start + INTERVAL '1 month';
    v_part_name TEXT := format('sensor_readings_p_%s', to_char(v_start, 'YYYY_MM'));
    v_default_relname TEXT;
    v_default_rows INTEGER := 0;
    v_moved_out INTEGER := 0;
    v_reinserted INTEGER := 0;
BEGIN
    SELECT c.relname
    INTO v_default_relname
    FROM pg_inherits i
    JOIN pg_class c ON c.oid = i.inhrelid
    WHERE i.inhparent = 'public.sensor_readings'::regclass
      AND pg_get_expr(c.relpartbound, c.oid) = 'DEFAULT'
    LIMIT 1;

    IF v_default_relname IS NOT NULL THEN
        EXECUTE format(
            'SELECT COUNT(*)::int FROM public.%I WHERE timestamp >= $1 AND timestamp < $2',
            v_default_relname
        ) INTO v_default_rows USING v_start, v_end;

        IF v_default_rows > 0 AND NOT p_move_default_rows THEN
            RAISE EXCEPTION
                'Cannot create partition % for [%, %): % existing row(s) in default partition % fall within this range. Invoke maintain_sensor_readings_partition(..., true) inside a transaction to migrate rows without data loss.',
                v_part_name, v_start, v_end, v_default_rows, v_default_relname;
        END IF;

        IF v_default_rows > 0 AND p_move_default_rows THEN
            DROP TABLE IF EXISTS pg_temp._tmp_sensor_partition_move;
            CREATE TEMP TABLE _tmp_sensor_partition_move (LIKE public.sensor_readings INCLUDING DEFAULTS) ON COMMIT DROP;

            EXECUTE format(
                'WITH moved AS (DELETE FROM public.%I WHERE timestamp >= $1 AND timestamp < $2 RETURNING *) INSERT INTO _tmp_sensor_partition_move SELECT * FROM moved',
                v_default_relname
            ) USING v_start, v_end;

            GET DIAGNOSTICS v_moved_out = ROW_COUNT;
            IF v_moved_out <> v_default_rows THEN
                RAISE EXCEPTION
                    'Transaction-safe partition split aborted: expected % row(s) from %, moved %.',
                    v_default_rows, v_default_relname, v_moved_out;
            END IF;
        END IF;
    END IF;

    BEGIN
        EXECUTE format(
            'CREATE TABLE public.%I PARTITION OF public.sensor_readings FOR VALUES FROM (%L) TO (%L)',
            v_part_name,
            v_start,
            v_end
        );
    EXCEPTION
        WHEN duplicate_table OR invalid_object_definition THEN
            IF v_moved_out > 0 THEN
                EXECUTE 'INSERT INTO public.sensor_readings SELECT * FROM _tmp_sensor_partition_move';
                DROP TABLE IF EXISTS pg_temp._tmp_sensor_partition_move;
            END IF;
            RETURN QUERY SELECT v_part_name, 'SKIPPED_OVERLAP'::TEXT, 0;
            RETURN;
    END;

    IF v_moved_out > 0 THEN
        INSERT INTO public.sensor_readings SELECT * FROM _tmp_sensor_partition_move;
        GET DIAGNOSTICS v_reinserted = ROW_COUNT;
        DROP TABLE IF EXISTS pg_temp._tmp_sensor_partition_move;

        IF v_reinserted <> v_moved_out THEN
            RAISE EXCEPTION
                'Transaction-safe partition split integrity failure: moved % row(s), re-inserted %.',
                v_moved_out, v_reinserted;
        END IF;

        RETURN QUERY SELECT v_part_name, 'CREATED_AND_MIGRATED_DEFAULT_ROWS'::TEXT, v_reinserted;
        RETURN;
    END IF;

    RETURN QUERY SELECT v_part_name, 'CREATED'::TEXT, 0;
END;
$$ LANGUAGE plpgsql;

-- Ensure rolling monthly partitions (-2..+12 months) plus DEFAULT fallback partition safely.
DO $$
DECLARE
    v_has_default BOOLEAN := false;
    v_month_offset INTEGER;
    v_base_month TIMESTAMPTZ := date_trunc('month', CURRENT_DATE::timestamptz);
    v_target_month TIMESTAMPTZ;
BEGIN
    SELECT EXISTS (
        SELECT 1
        FROM pg_inherits i
        JOIN pg_class c ON c.oid = i.inhrelid
        WHERE i.inhparent = 'public.sensor_readings'::regclass
          AND pg_get_expr(c.relpartbound, c.oid) = 'DEFAULT'
    ) INTO v_has_default;

    FOR v_month_offset IN -2..12 LOOP
        v_target_month := v_base_month + make_interval(months => v_month_offset);
        -- Never silently swallow DEFAULT-partition conflicts; if rows exist in a pre-existing DEFAULT
        -- partition inside [-2, +12] months, maintain_sensor_readings_partition(..., false) raises cleanly.
        PERFORM public.maintain_sensor_readings_partition(v_target_month, false);
    END LOOP;

    IF NOT v_has_default AND to_regclass('public.sensor_readings_default') IS NULL THEN
        CREATE TABLE public.sensor_readings_default PARTITION OF public.sensor_readings DEFAULT;
    END IF;
END $$;

-- ============================================================================
-- 6. REPAIR performance_metrics COLUMNS, UNIQUENESS, AND TRIGGER
-- ============================================================================

DO $$
DECLARE
    v_bench_type TEXT;
BEGIN
    SELECT data_type
    INTO v_bench_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'performance_metrics'
      AND column_name = 'benchmark_comparison';

    IF v_bench_type IS NULL THEN
        ALTER TABLE public.performance_metrics
            ADD COLUMN benchmark_comparison JSONB DEFAULT '{}'::jsonb;
    ELSIF v_bench_type <> 'jsonb' THEN
        ALTER TABLE public.performance_metrics
            ALTER COLUMN benchmark_comparison TYPE JSONB USING COALESCE(benchmark_comparison::jsonb, '{}'::jsonb);
    END IF;
END $$;

ALTER TABLE public.performance_metrics
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

-- Inspect for conflicting duplicate (farm_id, period_start, period_end) rows BEFORE adding UNIQUE constraint.
-- Refuse to discard differing metric records silently; collapse only exact identical duplicate rows.
DO $$
DECLARE
    v_conflict_count INTEGER := 0;
    v_sample_farm TEXT;
    v_sample_start DATE;
    v_sample_end DATE;
    v_has_period_unique BOOLEAN := false;
    v_existing_def TEXT;
BEGIN
    SELECT COUNT(*), MIN(a.farm_id), MIN(a.period_start), MIN(a.period_end)
    INTO v_conflict_count, v_sample_farm, v_sample_start, v_sample_end
    FROM public.performance_metrics a
    JOIN public.performance_metrics b
      ON a.farm_id = b.farm_id
     AND a.period_start = b.period_start
     AND a.period_end = b.period_end
     AND a.ctid < b.ctid
    WHERE a.yield_efficiency IS DISTINCT FROM b.yield_efficiency
       OR a.cost_efficiency IS DISTINCT FROM b.cost_efficiency
       OR a.resource_utilization IS DISTINCT FROM b.resource_utilization
       OR a.sustainability_score IS DISTINCT FROM b.sustainability_score
       OR a.total_yield_kg IS DISTINCT FROM b.total_yield_kg
       OR a.total_cost IS DISTINCT FROM b.total_cost
       OR a.total_revenue IS DISTINCT FROM b.total_revenue
       OR a.benchmark_comparison IS DISTINCT FROM b.benchmark_comparison;

    IF v_conflict_count > 0 THEN
        RAISE EXCEPTION
            'Cannot add unique constraint uq_performance_metrics_farm_period: detected % conflicting duplicate (farm_id, period_start, period_end) pair(s) in performance_metrics (sample farm_id=%, period=%..%). Reconcile conflicting records before re-running migration 002.',
            v_conflict_count, v_sample_farm, v_sample_start, v_sample_end;
    END IF;

    DELETE FROM public.performance_metrics a
    USING public.performance_metrics b
    WHERE a.farm_id = b.farm_id
      AND a.period_start = b.period_start
      AND a.period_end = b.period_end
      AND a.ctid < b.ctid
      AND a.yield_efficiency IS NOT DISTINCT FROM b.yield_efficiency
      AND a.cost_efficiency IS NOT DISTINCT FROM b.cost_efficiency
      AND a.resource_utilization IS NOT DISTINCT FROM b.resource_utilization
      AND a.sustainability_score IS NOT DISTINCT FROM b.sustainability_score
      AND a.total_yield_kg IS NOT DISTINCT FROM b.total_yield_kg
      AND a.total_cost IS NOT DISTINCT FROM b.total_cost
      AND a.total_revenue IS NOT DISTINCT FROM b.total_revenue
      AND a.benchmark_comparison IS NOT DISTINCT FROM b.benchmark_comparison;

    SELECT EXISTS (
        SELECT 1
        FROM pg_constraint c
        WHERE c.conrelid = 'public.performance_metrics'::regclass
          AND c.contype IN ('u', 'p')
          AND pg_get_constraintdef(c.oid) ~* '^\s*UNIQUE\s*\(\s*farm_id\s*,\s*period_start\s*,\s*period_end\s*\)\s*$'
    ) INTO v_has_period_unique;

    IF NOT v_has_period_unique THEN
        SELECT pg_get_constraintdef(oid)
        INTO v_existing_def
        FROM pg_constraint
        WHERE conrelid = 'public.performance_metrics'::regclass
          AND conname = 'uq_performance_metrics_farm_period';

        IF v_existing_def IS NOT NULL THEN
            ALTER TABLE public.performance_metrics DROP CONSTRAINT uq_performance_metrics_farm_period;
        END IF;

        ALTER TABLE public.performance_metrics
            ADD CONSTRAINT uq_performance_metrics_farm_period UNIQUE (farm_id, period_start, period_end);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgrelid = 'public.performance_metrics'::regclass
          AND tgname = 'update_performance_metrics_updated_at'
          AND NOT tgisinternal
    ) THEN
        CREATE TRIGGER update_performance_metrics_updated_at
            BEFORE UPDATE ON public.performance_metrics
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- ============================================================================
-- 7. CORRECT NUMERIC PRECISION WHERE TOO NARROW
-- ============================================================================

DO $$
DECLARE
    v_spec RECORD;
    v_prec INTEGER;
    v_scale INTEGER;
BEGIN
    FOR v_spec IN
        SELECT * FROM (VALUES
            ('yield_optimization_recommendations', 'roi_percentage', 10, 2),
            ('yield_optimization_recommendations', 'expected_impact_kg', 14, 2),
            ('yield_optimization_recommendations', 'estimated_cost', 14, 2),
            ('yield_optimization_recommendations', 'expected_benefit', 14, 2),
            ('crop_data', 'current_health_score', 5, 4),
            ('crop_data', 'target_yield_kg', 14, 2),
            ('yield_forecasts', 'predicted_yield_kg', 14, 2),
            ('yield_forecasts', 'confidence_level', 5, 4),
            ('yield_influencing_factors', 'impact_score', 5, 4),
            ('risk_categories', 'probability', 5, 4),
            ('risk_alerts', 'probability', 5, 4),
            ('optimization_plans', 'total_expected_savings', 14, 2),
            ('resource_allocations', 'current_usage_amount', 14, 2),
            ('resource_allocations', 'optimized_usage_amount', 14, 2),
            ('resource_allocations', 'expected_savings', 14, 2),
            ('resource_allocations', 'confidence_score', 5, 4),
            ('optimization_recommendations', 'expected_savings', 14, 2),
            ('sensor_readings', 'temperature', 6, 2),
            ('sensor_readings', 'wind_speed', 6, 2),
            ('sensor_readings', 'rainfall', 8, 2),
            ('sensor_readings', 'light_intensity', 10, 2),
            ('sensor_readings', 'quality_score', 5, 4),
            ('community_insights', 'success_rate', 5, 4),
            ('community_insights', 'average_improvement_percentage', 8, 2),
            ('farmer_testimonials', 'improvement_achieved', 8, 2),
            ('performance_metrics', 'yield_efficiency', 5, 4),
            ('performance_metrics', 'cost_efficiency', 5, 4),
            ('performance_metrics', 'resource_utilization', 5, 4),
            ('performance_metrics', 'sustainability_score', 5, 4),
            ('performance_metrics', 'total_yield_kg', 14, 2),
            ('performance_metrics', 'total_cost', 14, 2),
            ('performance_metrics', 'total_revenue', 14, 2),
            ('prediction_results', 'confidence', 5, 4)
        ) AS t(tbl, col, target_prec, target_scale)
    LOOP
        SELECT numeric_precision, numeric_scale
        INTO v_prec, v_scale
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = v_spec.tbl
          AND column_name = v_spec.col;

        IF v_prec IS NOT NULL AND (v_prec < v_spec.target_prec OR COALESCE(v_scale, 0) < v_spec.target_scale) THEN
            EXECUTE format(
                'ALTER TABLE public.%I ALTER COLUMN %I TYPE DECIMAL(%s, %s)',
                v_spec.tbl,
                v_spec.col,
                v_spec.target_prec,
                v_spec.target_scale
            );
        END IF;
    END LOOP;
END $$;

-- ============================================================================
-- 8. ADD MISSING FOREIGN-KEY AND QUERY INDEXES SAFELY
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_yield_forecasts_valid_until ON yield_forecasts(valid_until);
CREATE INDEX IF NOT EXISTS idx_yield_factors_forecast_id ON yield_influencing_factors(forecast_id);
CREATE INDEX IF NOT EXISTS idx_yield_recs_forecast_id ON yield_optimization_recommendations(forecast_id);
CREATE INDEX IF NOT EXISTS idx_risk_categories_assessment_id ON risk_categories(assessment_id);
CREATE INDEX IF NOT EXISTS idx_preventive_actions_alert_id ON preventive_actions(alert_id);
CREATE INDEX IF NOT EXISTS idx_resource_allocations_plan_id ON resource_allocations(plan_id);
CREATE INDEX IF NOT EXISTS idx_optimization_recommendations_plan_id ON optimization_recommendations(plan_id);
CREATE INDEX IF NOT EXISTS idx_farmer_testimonials_insight_id ON farmer_testimonials(insight_id);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_timestamp ON sensor_readings(timestamp);
CREATE INDEX IF NOT EXISTS idx_iot_devices_farm_status ON iot_devices(farm_id, status);
