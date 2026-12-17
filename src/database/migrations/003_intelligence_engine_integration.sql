-- Smart Farming Intelligence Database Schema
-- Migration 003: Phase 3 Intelligence Engine Integration
-- Adds persisted domain inputs (yield history, soil lab results, weather observations,
-- market price history), orchestration run tracking / idempotency, and explainability columns.

-- ============================================================================
-- 1. ADD EXPLAINABILITY, MODEL PROVENANCE & EXECUTION METADATA TO EXISTING TABLES
-- ============================================================================

ALTER TABLE public.yield_forecasts
    ADD COLUMN IF NOT EXISTS explanation TEXT,
    ADD COLUMN IF NOT EXISTS explainability JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS model_used VARCHAR(100);

ALTER TABLE public.risk_assessments
    ADD COLUMN IF NOT EXISTS explainability JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS engine_statuses JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS raw_details JSONB DEFAULT '{}'::jsonb;

DO $$
DECLARE
    v_char_len INTEGER;
BEGIN
    SELECT character_maximum_length
    INTO v_char_len
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'risk_categories'
      AND column_name = 'risk_level';

    IF v_char_len IS NOT NULL AND v_char_len < 50 THEN
        ALTER TABLE public.risk_categories
            ALTER COLUMN risk_level TYPE VARCHAR(50);
    END IF;
END $$;

ALTER TABLE public.optimization_plans
    ADD COLUMN IF NOT EXISTS crop_id VARCHAR(255),
    ADD COLUMN IF NOT EXISTS optimization_goals JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS explainability JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS plan_details JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.prediction_results
    ADD COLUMN IF NOT EXISTS crop_id VARCHAR(255),
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(255),
    ADD COLUMN IF NOT EXISTS explainability JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS missing_inputs JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS limitations JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS engine_name VARCHAR(100),
    ADD COLUMN IF NOT EXISTS status VARCHAR(40) DEFAULT 'COMPLETED';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.prediction_results'::regclass
          AND conname = 'prediction_results_status_check'
    ) THEN
        ALTER TABLE public.prediction_results
            ADD CONSTRAINT prediction_results_status_check
            CHECK (status IN ('COMPLETED', 'PARTIAL', 'UNAVAILABLE', 'FAILED'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_prediction_results_farm_generated
    ON public.prediction_results(farm_id, generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_risk_assessments_farm_date
    ON public.risk_assessments(farm_id, assessment_date DESC);
CREATE INDEX IF NOT EXISTS idx_optimization_plans_farm_type_date
    ON public.optimization_plans(farm_id, optimization_type, plan_date DESC);

-- ============================================================================
-- 2. PERSISTED HISTORICAL YIELDS (YieldPredictor & Performance Tracking)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.crop_yield_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    history_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES public.farm_profiles(farm_id),
    crop_id VARCHAR(255) REFERENCES public.crop_data(crop_id),
    crop_type VARCHAR(100) NOT NULL,
    harvest_year INTEGER NOT NULL CHECK (harvest_year >= 1900 AND harvest_year <= 2100),
    harvest_date DATE,
    actual_yield_kg DECIMAL(14, 2) NOT NULL CHECK (actual_yield_kg >= 0),
    area_planted_acres DECIMAL(10, 2) CHECK (area_planted_acres IS NULL OR area_planted_acres > 0),
    yield_per_acre DECIMAL(14, 2),
    weather_summary JSONB DEFAULT '{}'::jsonb,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_crop_yield_history_farm_crop_year
    ON public.crop_yield_history(farm_id, crop_type, harvest_year DESC);

-- ============================================================================
-- 3. PERSISTED SOIL LABORATORY RESULTS (FertilizerOptimizer)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.soil_test_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sample_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES public.farm_profiles(farm_id),
    sample_date TIMESTAMP WITH TIME ZONE NOT NULL,
    ph DECIMAL(4, 2) CHECK (ph IS NULL OR (ph >= 0 AND ph <= 14)),
    organic_matter_pct DECIMAL(5, 2) CHECK (organic_matter_pct IS NULL OR (organic_matter_pct >= 0 AND organic_matter_pct <= 100)),
    nitrogen_ppm DECIMAL(10, 2) CHECK (nitrogen_ppm IS NULL OR nitrogen_ppm >= 0),
    phosphorus_ppm DECIMAL(10, 2) CHECK (phosphorus_ppm IS NULL OR phosphorus_ppm >= 0),
    potassium_ppm DECIMAL(10, 2) CHECK (potassium_ppm IS NULL OR potassium_ppm >= 0),
    electrical_conductivity DECIMAL(8, 2),
    micronutrients JSONB DEFAULT '{}'::jsonb,
    laboratory_name VARCHAR(255),
    raw_results JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_soil_test_results_farm_date
    ON public.soil_test_results(farm_id, sample_date DESC);

-- ============================================================================
-- 4. PERSISTED WEATHER OBSERVATIONS & FORECASTS (Irrigation, Yield, Weather Risk)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.weather_observations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    observation_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES public.farm_profiles(farm_id),
    observed_at TIMESTAMP WITH TIME ZONE NOT NULL,
    source VARCHAR(100) NOT NULL DEFAULT 'SUPPLIED',
    is_forecast BOOLEAN NOT NULL DEFAULT false,
    temperature_c DECIMAL(6, 2),
    temp_min_c DECIMAL(6, 2),
    temp_max_c DECIMAL(6, 2),
    humidity_pct DECIMAL(5, 2) CHECK (humidity_pct IS NULL OR (humidity_pct >= 0 AND humidity_pct <= 100)),
    rainfall_mm DECIMAL(8, 2) CHECK (rainfall_mm IS NULL OR rainfall_mm >= 0),
    wind_speed_kmh DECIMAL(6, 2) CHECK (wind_speed_kmh IS NULL OR wind_speed_kmh >= 0),
    solar_radiation DECIMAL(8, 2),
    evapotranspiration_mm DECIMAL(8, 2),
    raw_payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_weather_observations_farm_observed
    ON public.weather_observations(farm_id, observed_at DESC);

-- ============================================================================
-- 5. PERSISTED MARKET PRICE HISTORY (MarketForecaster & MarketRiskAssessor)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.market_price_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    price_id VARCHAR(255) UNIQUE NOT NULL,
    crop_type VARCHAR(100) NOT NULL,
    region VARCHAR(255) NOT NULL,
    mandi_name VARCHAR(255),
    recorded_date DATE NOT NULL,
    price_per_quintal DECIMAL(12, 2) NOT NULL CHECK (price_per_quintal >= 0),
    volume_quintals DECIMAL(14, 2) CHECK (volume_quintals IS NULL OR volume_quintals >= 0),
    market_condition VARCHAR(50),
    source VARCHAR(100) NOT NULL DEFAULT 'SUPPLIED',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_market_price_history_crop_region_date
    ON public.market_price_history(crop_type, region, recorded_date DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_market_price_history_entry
    ON public.market_price_history(crop_type, region, COALESCE(mandi_name, ''), recorded_date);

-- ============================================================================
-- 6. ORCHESTRATION RUNS, FAILED ENGINE AUDIT & REQUEST IDEMPOTENCY
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.intelligence_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES public.farm_profiles(farm_id),
    idempotency_key VARCHAR(255),
    request_type VARCHAR(100) NOT NULL,
    status VARCHAR(40) NOT NULL CHECK (status IN ('COMPLETED', 'PARTIAL', 'INSUFFICIENT_DATA', 'FAILED')),
    engine_statuses JSONB NOT NULL DEFAULT '{}'::jsonb,
    missing_inputs JSONB NOT NULL DEFAULT '[]'::jsonb,
    failed_engines JSONB NOT NULL DEFAULT '[]'::jsonb,
    response_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_intelligence_runs_farm_created
    ON public.intelligence_runs(farm_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_intelligence_runs_farm_idempotency
    ON public.intelligence_runs(farm_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;
