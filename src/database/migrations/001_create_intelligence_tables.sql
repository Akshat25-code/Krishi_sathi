-- Smart Farming Intelligence Database Schema
-- Migration 001: Create core intelligence tables

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- FARM PROFILE AND CONTEXT TABLES
-- ============================================================================

-- Farm profiles table
CREATE TABLE farm_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farm_id VARCHAR(255) UNIQUE NOT NULL,
    farmer_id VARCHAR(255) NOT NULL,
    farm_name VARCHAR(255),
    location_latitude DECIMAL(10, 8) NOT NULL,
    location_longitude DECIMAL(11, 8) NOT NULL,
    location_altitude DECIMAL(8, 2),
    farm_size_acres DECIMAL(10, 2) NOT NULL,
    soil_type VARCHAR(100),
    irrigation_type VARCHAR(100),
    technology_level VARCHAR(50),
    preferred_language VARCHAR(10) DEFAULT 'hi',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Crop data table
CREATE TABLE crop_data (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    crop_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES farm_profiles(farm_id),
    crop_type VARCHAR(100) NOT NULL,
    variety VARCHAR(255),
    planting_date DATE NOT NULL,
    expected_harvest_date DATE,
    current_growth_stage VARCHAR(50),
    area_planted_acres DECIMAL(10, 2) NOT NULL,
    target_yield_kg DECIMAL(12, 2),
    current_health_score DECIMAL(3, 2) CHECK (current_health_score >= 0 AND current_health_score <= 1),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- PREDICTIVE ANALYTICS TABLES
-- ============================================================================

-- Yield forecasts table
CREATE TABLE yield_forecasts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    forecast_id VARCHAR(255) UNIQUE NOT NULL,
    crop_id VARCHAR(255) NOT NULL REFERENCES crop_data(crop_id),
    forecast_date TIMESTAMP WITH TIME ZONE NOT NULL,
    predicted_yield_kg DECIMAL(12, 2) NOT NULL,
    confidence_level DECIMAL(3, 2) NOT NULL CHECK (confidence_level >= 0 AND confidence_level <= 1),
    model_version VARCHAR(50),
    scenario_type VARCHAR(50) DEFAULT 'MOST_LIKELY',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    valid_until TIMESTAMP WITH TIME ZONE
);

-- Yield influencing factors table
CREATE TABLE yield_influencing_factors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    forecast_id VARCHAR(255) NOT NULL REFERENCES yield_forecasts(forecast_id),
    factor_name VARCHAR(255) NOT NULL,
    impact_score DECIMAL(3, 2) NOT NULL CHECK (impact_score >= -1 AND impact_score <= 1),
    description TEXT,
    is_actionable BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Yield optimization recommendations table
CREATE TABLE yield_optimization_recommendations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recommendation_id VARCHAR(255) UNIQUE NOT NULL,
    forecast_id VARCHAR(255) NOT NULL REFERENCES yield_forecasts(forecast_id),
    action_description TEXT NOT NULL,
    expected_impact_kg DECIMAL(10, 2),
    estimated_cost DECIMAL(10, 2),
    expected_benefit DECIMAL(10, 2),
    roi_percentage DECIMAL(5, 2),
    urgency_level VARCHAR(20) CHECK (urgency_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    implementation_time_hours INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- RISK ASSESSMENT TABLES
-- ============================================================================

-- Risk assessments table
CREATE TABLE risk_assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assessment_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES farm_profiles(farm_id),
    assessment_date TIMESTAMP WITH TIME ZONE NOT NULL,
    time_horizon_hours INTEGER NOT NULL,
    overall_risk_score INTEGER NOT NULL CHECK (overall_risk_score >= 0 AND overall_risk_score <= 100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE
);

-- Risk categories table
CREATE TABLE risk_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assessment_id VARCHAR(255) NOT NULL REFERENCES risk_assessments(assessment_id),
    category VARCHAR(50) NOT NULL CHECK (category IN ('WEATHER', 'DISEASE', 'PEST', 'MARKET', 'OPERATIONAL')),
    risk_level VARCHAR(20) NOT NULL,
    probability DECIMAL(3, 2) NOT NULL CHECK (probability >= 0 AND probability <= 1),
    potential_impact_description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Risk alerts table
CREATE TABLE risk_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    alert_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES farm_profiles(farm_id),
    risk_type VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    probability DECIMAL(3, 2) NOT NULL CHECK (probability >= 0 AND probability <= 1),
    time_to_impact_hours INTEGER,
    alert_message TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- Preventive actions table
CREATE TABLE preventive_actions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    action_id VARCHAR(255) UNIQUE NOT NULL,
    alert_id VARCHAR(255) NOT NULL REFERENCES risk_alerts(alert_id),
    action_description TEXT NOT NULL,
    priority INTEGER NOT NULL CHECK (priority >= 1 AND priority <= 10),
    estimated_cost DECIMAL(10, 2),
    time_to_complete_hours INTEGER,
    required_resources TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- RESOURCE OPTIMIZATION TABLES
-- ============================================================================

-- Optimization plans table
CREATE TABLE optimization_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    plan_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES farm_profiles(farm_id),
    plan_date TIMESTAMP WITH TIME ZONE NOT NULL,
    optimization_type VARCHAR(100) NOT NULL,
    total_expected_savings DECIMAL(12, 2),
    implementation_status VARCHAR(50) DEFAULT 'PENDING',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Resource allocations table
CREATE TABLE resource_allocations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    allocation_id VARCHAR(255) UNIQUE NOT NULL,
    plan_id VARCHAR(255) NOT NULL REFERENCES optimization_plans(plan_id),
    resource_type VARCHAR(50) NOT NULL CHECK (resource_type IN ('WATER', 'FERTILIZER', 'PESTICIDE', 'SEEDS', 'LABOR', 'EQUIPMENT')),
    current_usage_amount DECIMAL(12, 2),
    current_usage_unit VARCHAR(20),
    optimized_usage_amount DECIMAL(12, 2),
    optimized_usage_unit VARCHAR(20),
    expected_savings DECIMAL(10, 2),
    confidence_score DECIMAL(3, 2) CHECK (confidence_score >= 0 AND confidence_score <= 1),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Optimization recommendations table
CREATE TABLE optimization_recommendations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recommendation_id VARCHAR(255) UNIQUE NOT NULL,
    plan_id VARCHAR(255) NOT NULL REFERENCES optimization_plans(plan_id),
    resource_type VARCHAR(50) NOT NULL,
    recommendation_text TEXT NOT NULL,
    expected_savings DECIMAL(10, 2),
    implementation_difficulty VARCHAR(20) CHECK (implementation_difficulty IN ('EASY', 'MEDIUM', 'HARD')),
    priority VARCHAR(20) CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- IOT AND SENSOR DATA TABLES
-- ============================================================================

-- IoT devices table
CREATE TABLE iot_devices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    device_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES farm_profiles(farm_id),
    device_type VARCHAR(50) NOT NULL CHECK (device_type IN ('SOIL_MOISTURE', 'TEMPERATURE', 'HUMIDITY', 'PH_SENSOR', 'LIGHT_SENSOR', 'WEATHER_STATION')),
    device_name VARCHAR(255),
    location_latitude DECIMAL(10, 8),
    location_longitude DECIMAL(11, 8),
    installation_date DATE,
    last_communication TIMESTAMP WITH TIME ZONE,
    battery_level INTEGER CHECK (battery_level >= 0 AND battery_level <= 100),
    status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'ERROR')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Sensor readings table (partitioned by date for performance)
CREATE TABLE sensor_readings (
    id UUID DEFAULT uuid_generate_v4(),
    reading_id VARCHAR(255) NOT NULL,
    device_id VARCHAR(255) NOT NULL REFERENCES iot_devices(device_id),
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    temperature DECIMAL(5, 2),
    humidity DECIMAL(5, 2),
    soil_moisture DECIMAL(5, 2),
    soil_ph DECIMAL(4, 2),
    light_intensity DECIMAL(8, 2),
    wind_speed DECIMAL(5, 2),
    rainfall DECIMAL(6, 2),
    quality_score DECIMAL(3, 2) NOT NULL CHECK (quality_score >= 0 AND quality_score <= 1),
    calibration_status VARCHAR(20) DEFAULT 'CALIBRATED',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id, timestamp)
) PARTITION BY RANGE (timestamp);

-- Create partitions for sensor readings (current month and next month)
CREATE TABLE sensor_readings_current PARTITION OF sensor_readings
    FOR VALUES FROM (date_trunc('month', CURRENT_DATE)) 
    TO (date_trunc('month', CURRENT_DATE + INTERVAL '1 month'));

CREATE TABLE sensor_readings_next PARTITION OF sensor_readings
    FOR VALUES FROM (date_trunc('month', CURRENT_DATE + INTERVAL '1 month')) 
    TO (date_trunc('month', CURRENT_DATE + INTERVAL '2 months'));

-- ============================================================================
-- COLLABORATIVE INTELLIGENCE TABLES
-- ============================================================================

-- Community insights table
CREATE TABLE community_insights (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    insight_id VARCHAR(255) UNIQUE NOT NULL,
    practice_type VARCHAR(50) NOT NULL CHECK (practice_type IN ('IRRIGATION', 'FERTILIZATION', 'PEST_CONTROL', 'CROP_ROTATION', 'SOIL_MANAGEMENT')),
    crop_type VARCHAR(100),
    region VARCHAR(255),
    success_rate DECIMAL(3, 2) CHECK (success_rate >= 0 AND success_rate <= 1),
    average_improvement_percentage DECIMAL(5, 2),
    sample_size INTEGER NOT NULL,
    insight_description TEXT NOT NULL,
    applicable_conditions JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Farmer testimonials table
CREATE TABLE farmer_testimonials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    testimonial_id VARCHAR(255) UNIQUE NOT NULL,
    insight_id VARCHAR(255) NOT NULL REFERENCES community_insights(insight_id),
    farmer_id VARCHAR(255) NOT NULL,
    testimonial_text TEXT NOT NULL,
    improvement_achieved DECIMAL(5, 2),
    verification_status VARCHAR(20) DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Performance metrics table
CREATE TABLE performance_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    metric_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES farm_profiles(farm_id),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    yield_efficiency DECIMAL(3, 2) CHECK (yield_efficiency >= 0 AND yield_efficiency <= 1),
    cost_efficiency DECIMAL(3, 2) CHECK (cost_efficiency >= 0 AND cost_efficiency <= 1),
    resource_utilization DECIMAL(3, 2) CHECK (resource_utilization >= 0 AND resource_utilization <= 1),
    sustainability_score DECIMAL(3, 2) CHECK (sustainability_score >= 0 AND sustainability_score <= 1),
    total_yield_kg DECIMAL(12, 2),
    total_cost DECIMAL(12, 2),
    total_revenue DECIMAL(12, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- PREDICTION RESULTS AND ANALYSIS TABLES
-- ============================================================================

-- Prediction results table
CREATE TABLE prediction_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    prediction_id VARCHAR(255) UNIQUE NOT NULL,
    farm_id VARCHAR(255) NOT NULL REFERENCES farm_profiles(farm_id),
    analysis_type VARCHAR(50) NOT NULL CHECK (analysis_type IN ('YIELD_PREDICTION', 'RISK_ASSESSMENT', 'RESOURCE_OPTIMIZATION', 'GROWTH_FORECAST', 'MARKET_ANALYSIS')),
    result_data JSONB NOT NULL,
    confidence DECIMAL(3, 2) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    model_version VARCHAR(50),
    generated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    valid_until TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE OPTIMIZATION
-- ============================================================================

-- Farm profiles indexes
CREATE INDEX idx_farm_profiles_farmer_id ON farm_profiles(farmer_id);
CREATE INDEX idx_farm_profiles_location ON farm_profiles(location_latitude, location_longitude);

-- Crop data indexes
CREATE INDEX idx_crop_data_farm_id ON crop_data(farm_id);
CREATE INDEX idx_crop_data_crop_type ON crop_data(crop_type);
CREATE INDEX idx_crop_data_growth_stage ON crop_data(current_growth_stage);

-- Yield forecasts indexes
CREATE INDEX idx_yield_forecasts_crop_id ON yield_forecasts(crop_id);
CREATE INDEX idx_yield_forecasts_date ON yield_forecasts(forecast_date);
CREATE INDEX idx_yield_forecasts_confidence ON yield_forecasts(confidence_level);

-- Risk assessments indexes
CREATE INDEX idx_risk_assessments_farm_id ON risk_assessments(farm_id);
CREATE INDEX idx_risk_assessments_date ON risk_assessments(assessment_date);
CREATE INDEX idx_risk_assessments_score ON risk_assessments(overall_risk_score);

-- Risk alerts indexes
CREATE INDEX idx_risk_alerts_farm_id ON risk_alerts(farm_id);
CREATE INDEX idx_risk_alerts_active ON risk_alerts(is_active) WHERE is_active = true;
CREATE INDEX idx_risk_alerts_severity ON risk_alerts(severity);

-- Optimization plans indexes
CREATE INDEX idx_optimization_plans_farm_id ON optimization_plans(farm_id);
CREATE INDEX idx_optimization_plans_date ON optimization_plans(plan_date);
CREATE INDEX idx_optimization_plans_status ON optimization_plans(implementation_status);

-- IoT devices indexes
CREATE INDEX idx_iot_devices_farm_id ON iot_devices(farm_id);
CREATE INDEX idx_iot_devices_type ON iot_devices(device_type);
CREATE INDEX idx_iot_devices_status ON iot_devices(status);

-- Sensor readings indexes
CREATE INDEX idx_sensor_readings_device_timestamp ON sensor_readings(device_id, timestamp);
CREATE INDEX idx_sensor_readings_quality ON sensor_readings(quality_score) WHERE quality_score >= 0.7;

-- Community insights indexes
CREATE INDEX idx_community_insights_practice_type ON community_insights(practice_type);
CREATE INDEX idx_community_insights_crop_region ON community_insights(crop_type, region);
CREATE INDEX idx_community_insights_success_rate ON community_insights(success_rate);

-- Performance metrics indexes
CREATE INDEX idx_performance_metrics_farm_id ON performance_metrics(farm_id);
CREATE INDEX idx_performance_metrics_period ON performance_metrics(period_start, period_end);

-- Prediction results indexes
CREATE INDEX idx_prediction_results_farm_id ON prediction_results(farm_id);
CREATE INDEX idx_prediction_results_type ON prediction_results(analysis_type);
CREATE INDEX idx_prediction_results_generated ON prediction_results(generated_at);
CREATE INDEX idx_prediction_results_valid ON prediction_results(valid_until) WHERE valid_until > CURRENT_TIMESTAMP;

-- ============================================================================
-- TRIGGERS FOR AUTOMATIC TIMESTAMP UPDATES
-- ============================================================================

-- Function to update timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers to tables with updated_at columns
CREATE TRIGGER update_farm_profiles_updated_at BEFORE UPDATE ON farm_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_crop_data_updated_at BEFORE UPDATE ON crop_data FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_optimization_plans_updated_at BEFORE UPDATE ON optimization_plans FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_iot_devices_updated_at BEFORE UPDATE ON iot_devices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_community_insights_updated_at BEFORE UPDATE ON community_insights FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();