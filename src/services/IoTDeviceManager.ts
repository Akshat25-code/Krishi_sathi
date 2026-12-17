/**
 * IoT Device Manager for Smart Farming Intelligence
 * 
 * This service manages IoT device connectivity, data collection, and real-time
 * processing for agricultural sensors and monitoring equipment.
 */

import { EventEmitter } from 'events';
import { FarmContext } from '../types/intelligence';

// ============================================================================
// IOT DEVICE INTERFACES
// ============================================================================

export interface IoTDevice {
  deviceId: string;
  deviceType: DeviceType;
  deviceName: string;
  location: DeviceLocation;
  status: DeviceStatus;
  lastSeen: Date;
  batteryLevel?: number;
  signalStrength?: number;
  firmware: string;
  configuration: DeviceConfiguration;
  capabilities: DeviceCapability[];
  metadata: Record<string, any>;
}

export interface DeviceLocation {
  fieldId: string;
  coordinates: {
    latitude: number;
    longitude: number;
    altitude?: number;
  };
  zone?: string;
  description?: string;
}

export interface SensorReading {
  readingId: string;
  deviceId: string;
  sensorType: SensorType;
  timestamp: Date;
  value: number;
  unit: string;
  quality: DataQuality;
  metadata?: Record<string, any>;
}

export interface DeviceConfiguration {
  samplingInterval: number; // seconds
  transmissionInterval: number; // seconds
  thresholds: SensorThreshold[];
  calibration: CalibrationData;
  powerManagement: PowerSettings;
}

export interface SensorThreshold {
  sensorType: SensorType;
  minValue: number;
  maxValue: number;
  criticalMin?: number;
  criticalMax?: number;
  alertEnabled: boolean;
}

export interface CalibrationData {
  lastCalibrated: Date;
  calibrationCoefficients: Record<string, number>;
  accuracy: number;
  nextCalibrationDue: Date;
}

export interface PowerSettings {
  sleepMode: boolean;
  wakeupInterval: number; // seconds
  lowPowerThreshold: number; // percentage
  shutdownThreshold: number; // percentage
}

export interface DeviceCapability {
  capabilityType: CapabilityType;
  parameters: Record<string, any>;
  isEnabled: boolean;
}

export interface DataStreamConfig {
  streamId: string;
  deviceIds: string[];
  sensorTypes: SensorType[];
  aggregationInterval: number; // seconds
  bufferSize: number;
  compressionEnabled: boolean;
}

export interface DeviceHealthMetrics {
  deviceId: string;
  uptime: number; // hours
  dataTransmissionRate: number; // readings per hour
  errorRate: number; // percentage
  batteryDrainRate: number; // percentage per day
  signalQuality: number; // 0-1
  lastMaintenance: Date;
  nextMaintenanceDue: Date;
}

// Enums and Types
export type DeviceType = 
  | 'SOIL_MOISTURE_SENSOR'
  | 'WEATHER_STATION'
  | 'TEMPERATURE_SENSOR'
  | 'HUMIDITY_SENSOR'
  | 'PH_SENSOR'
  | 'NUTRIENT_SENSOR'
  | 'LIGHT_SENSOR'
  | 'CAMERA'
  | 'IRRIGATION_CONTROLLER'
  | 'PEST_TRAP'
  | 'WATER_LEVEL_SENSOR';

export type DeviceStatus = 'ONLINE' | 'OFFLINE' | 'MAINTENANCE' | 'ERROR' | 'CALIBRATING';
export type SensorType = 'TEMPERATURE' | 'HUMIDITY' | 'SOIL_MOISTURE' | 'PH' | 'NITROGEN' | 'PHOSPHORUS' | 'POTASSIUM' | 'LIGHT' | 'PRESSURE' | 'WIND_SPEED' | 'RAINFALL';
export type DataQuality = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'INVALID';
export type CapabilityType = 'REMOTE_CONTROL' | 'AUTOMATED_RESPONSE' | 'DATA_LOGGING' | 'ALERT_GENERATION' | 'SELF_CALIBRATION';

export class IoTDeviceManager extends EventEmitter {
  private farmContext: FarmContext;
  private devices: Map<string, IoTDevice>;
  private dataStreams: Map<string, DataStreamConfig>;
  private realtimeReadings: Map<string, SensorReading[]>;
  private deviceHealth: Map<string, DeviceHealthMetrics>;
  private connectionPool: Map<string, any>; // Protocol-specific connections
  private config: IoTManagerConfig;

  constructor(farmContext: FarmContext, config: IoTManagerConfig) {
    super();
    this.farmContext = farmContext;
    this.config = config;
    this.devices = new Map();
    this.dataStreams = new Map();
    this.realtimeReadings = new Map();
    this.deviceHealth = new Map();
    this.connectionPool = new Map();
    this.initializeManager();
  }

  /**
   * Initialize IoT Device Manager
   */
  async initializeManager(): Promise<void> {
    console.log(`🔌 Initializing IoT Device Manager for farm ${this.farmContext.farmProfile.farmId}`);
    
    try {
      // Discover and register existing devices
      await this.discoverDevices();
      
      // Initialize data streams
      await this.initializeDataStreams();
      
      // Start device health monitoring
      this.startHealthMonitoring();
      
      // Start real-time data collection
      this.startDataCollection();
      
      console.log(`✅ IoT Device Manager initialized with ${this.devices.size} devices`);
      
    } catch (error) {
      console.error('❌ IoT Device Manager initialization failed:', error);
      throw error;
    }
  }

  /**
   * Register a new IoT device
   */
  async registerDevice(deviceConfig: Partial<IoTDevice>): Promise<string> {
    const deviceId = deviceConfig.deviceId || `device_${Date.now()}`;
    
    const device: IoTDevice = {
      deviceId,
      deviceType: deviceConfig.deviceType || 'TEMPERATURE_SENSOR',
      deviceName: deviceConfig.deviceName || `Device ${deviceId}`,
      location: deviceConfig.location || {
        fieldId: 'default',
        coordinates: { latitude: 0, longitude: 0 }
      },
      status: 'OFFLINE',
      lastSeen: new Date(),
      batteryLevel: deviceConfig.batteryLevel || 100,
      signalStrength: deviceConfig.signalStrength || 0,
      firmware: deviceConfig.firmware || '1.0.0',
      configuration: deviceConfig.configuration || this.getDefaultConfiguration(),
      capabilities: deviceConfig.capabilities || [],
      metadata: deviceConfig.metadata || {}
    };
    
    this.devices.set(deviceId, device);
    
    // Initialize device health metrics
    this.deviceHealth.set(deviceId, {
      deviceId,
      uptime: 0,
      dataTransmissionRate: 0,
      errorRate: 0,
      batteryDrainRate: 0,
      signalQuality: 0,
      lastMaintenance: new Date(),
      nextMaintenanceDue: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
    });
    
    // Initialize data buffer
    this.realtimeReadings.set(deviceId, []);
    
    console.log(`📱 Device registered: ${device.deviceName} (${deviceId})`);
    
    this.emit('deviceRegistered', { deviceId, device });
    
    return deviceId;
  }

  /**
   * Connect to a device and establish communication
   */
  async connectDevice(deviceId: string): Promise<boolean> {
    const device = this.devices.get(deviceId);
    if (!device) {
      throw new Error(`Device ${deviceId} not found`);
    }
    
    try {
      console.log(`🔗 Connecting to device: ${device.deviceName}`);
      
      // Simulate connection based on device type
      const connection = await this.establishConnection(device);
      
      if (connection) {
        this.connectionPool.set(deviceId, connection);
        device.status = 'ONLINE';
        device.lastSeen = new Date();
        
        // Start device-specific data collection
        this.startDeviceDataCollection(deviceId);
        
        console.log(`✅ Device connected: ${device.deviceName}`);
        
        this.emit('deviceConnected', { deviceId, device });
        
        return true;
      }
      
      return false;
      
    } catch (error) {
      console.error(`❌ Failed to connect device ${deviceId}:`, error);
      device.status = 'ERROR';
      this.emit('deviceConnectionFailed', { deviceId, error });
      return false;
    }
  }

  /**
   * Disconnect from a device
   */
  async disconnectDevice(deviceId: string): Promise<boolean> {
    const device = this.devices.get(deviceId);
    if (!device) {
      return false;
    }
    
    try {
      const connection = this.connectionPool.get(deviceId);
      if (connection) {
        await this.closeConnection(connection);
        this.connectionPool.delete(deviceId);
      }
      
      device.status = 'OFFLINE';
      
      console.log(`🔌 Device disconnected: ${device.deviceName}`);
      
      this.emit('deviceDisconnected', { deviceId, device });
      
      return true;
      
    } catch (error) {
      console.error(`❌ Failed to disconnect device ${deviceId}:`, error);
      return false;
    }
  }

  /**
   * Get real-time sensor reading from device
   */
  async getSensorReading(deviceId: string, sensorType: SensorType): Promise<SensorReading | null> {
    const device = this.devices.get(deviceId);
    if (!device || device.status !== 'ONLINE') {
      return null;
    }
    
    try {
      // Simulate sensor reading based on type
      const reading = await this.readSensorValue(device, sensorType);
      
      if (reading) {
        // Store in real-time buffer
        const readings = this.realtimeReadings.get(deviceId) || [];
        readings.push(reading);
        
        // Keep only recent readings (last 100)
        if (readings.length > 100) {
          readings.splice(0, readings.length - 100);
        }
        
        this.realtimeReadings.set(deviceId, readings);
        
        // Emit real-time data event
        this.emit('sensorReading', { deviceId, reading });
        
        // Check thresholds and generate alerts
        await this.checkThresholds(device, reading);
      }
      
      return reading;
      
    } catch (error) {
      console.error(`❌ Failed to read sensor ${sensorType} from device ${deviceId}:`, error);
      return null;
    }
  }

  /**
   * Get device status and health metrics
   */
  getDeviceStatus(deviceId: string): { device: IoTDevice | null; health: DeviceHealthMetrics | null } {
    return {
      device: this.devices.get(deviceId) || null,
      health: this.deviceHealth.get(deviceId) || null
    };
  }

  /**
   * Get all devices with their current status
   */
  getAllDevices(): IoTDevice[] {
    return Array.from(this.devices.values());
  }

  /**
   * Get recent sensor readings for a device
   */
  getRecentReadings(deviceId: string, limit: number = 10): SensorReading[] {
    const readings = this.realtimeReadings.get(deviceId) || [];
    return readings.slice(-limit);
  }

  /**
   * Configure device settings
   */
  async configureDevice(deviceId: string, configuration: Partial<DeviceConfiguration>): Promise<boolean> {
    const device = this.devices.get(deviceId);
    if (!device) {
      return false;
    }
    
    try {
      // Update device configuration
      device.configuration = { ...device.configuration, ...configuration };
      
      // Send configuration to device if online
      if (device.status === 'ONLINE') {
        await this.sendConfiguration(device);
      }
      
      console.log(`⚙️ Device configured: ${device.deviceName}`);
      
      this.emit('deviceConfigured', { deviceId, configuration });
      
      return true;
      
    } catch (error) {
      console.error(`❌ Failed to configure device ${deviceId}:`, error);
      return false;
    }
  }

  /**
   * Calibrate device sensors
   */
  async calibrateDevice(deviceId: string, calibrationData: Partial<CalibrationData>): Promise<boolean> {
    const device = this.devices.get(deviceId);
    if (!device) {
      return false;
    }
    
    try {
      device.status = 'CALIBRATING';
      
      // Update calibration data
      device.configuration.calibration = {
        ...device.configuration.calibration,
        ...calibrationData,
        lastCalibrated: new Date(),
        nextCalibrationDue: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) // 90 days
      };
      
      // Perform calibration process
      await this.performCalibration(device);
      
      device.status = 'ONLINE';
      
      console.log(`🎯 Device calibrated: ${device.deviceName}`);
      
      this.emit('deviceCalibrated', { deviceId, calibrationData });
      
      return true;
      
    } catch (error) {
      console.error(`❌ Failed to calibrate device ${deviceId}:`, error);
      device.status = 'ERROR';
      return false;
    }
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private async discoverDevices(): Promise<void> {
    // Simulate device discovery
    const mockDevices = [
      {
        deviceType: 'SOIL_MOISTURE_SENSOR' as DeviceType,
        deviceName: 'Soil Moisture Sensor - Field A',
        location: {
          fieldId: 'field_a',
          coordinates: { latitude: 40.7128, longitude: -74.0060 },
          zone: 'Zone 1'
        },
        capabilities: [
          { capabilityType: 'DATA_LOGGING' as CapabilityType, parameters: {}, isEnabled: true },
          { capabilityType: 'ALERT_GENERATION' as CapabilityType, parameters: {}, isEnabled: true }
        ]
      },
      {
        deviceType: 'WEATHER_STATION' as DeviceType,
        deviceName: 'Weather Station - Central',
        location: {
          fieldId: 'central',
          coordinates: { latitude: 40.7130, longitude: -74.0058 },
          zone: 'Central'
        },
        capabilities: [
          { capabilityType: 'DATA_LOGGING' as CapabilityType, parameters: {}, isEnabled: true },
          { capabilityType: 'AUTOMATED_RESPONSE' as CapabilityType, parameters: {}, isEnabled: true }
        ]
      }
    ];
    
    for (const deviceConfig of mockDevices) {
      await this.registerDevice(deviceConfig);
    }
  }

  private async initializeDataStreams(): Promise<void> {
    // Create default data streams
    const defaultStream: DataStreamConfig = {
      streamId: 'main_stream',
      deviceIds: Array.from(this.devices.keys()),
      sensorTypes: ['TEMPERATURE', 'HUMIDITY', 'SOIL_MOISTURE'],
      aggregationInterval: 300, // 5 minutes
      bufferSize: 1000,
      compressionEnabled: true
    };
    
    this.dataStreams.set('main_stream', defaultStream);
  }

  private startHealthMonitoring(): void {
    setInterval(() => {
      this.updateDeviceHealth();
    }, 60000); // Every minute
  }

  private startDataCollection(): void {
    setInterval(() => {
      this.collectDataFromAllDevices();
    }, this.config.dataCollectionInterval);
  }

  private startDeviceDataCollection(deviceId: string): void {
    const device = this.devices.get(deviceId);
    if (!device) return;
    
    const interval = setInterval(async () => {
      if (device.status === 'ONLINE') {
        // Collect data from all sensor types for this device
        const sensorTypes: SensorType[] = ['TEMPERATURE', 'HUMIDITY', 'SOIL_MOISTURE'];
        
        for (const sensorType of sensorTypes) {
          await this.getSensorReading(deviceId, sensorType);
        }
      } else {
        clearInterval(interval);
      }
    }, device.configuration.samplingInterval * 1000);
  }

  private async establishConnection(device: IoTDevice): Promise<any> {
    // Simulate connection establishment
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    return {
      deviceId: device.deviceId,
      protocol: this.getProtocolForDevice(device.deviceType),
      connected: true,
      connectionTime: new Date()
    };
  }

  private async closeConnection(connection: any): Promise<void> {
    // Simulate connection closure
    connection.connected = false;
  }

  private async readSensorValue(device: IoTDevice, sensorType: SensorType): Promise<SensorReading> {
    // Simulate sensor reading with realistic values
    const baseValues = {
      TEMPERATURE: 22 + Math.random() * 10, // 22-32°C
      HUMIDITY: 50 + Math.random() * 30, // 50-80%
      SOIL_MOISTURE: 30 + Math.random() * 40, // 30-70%
      PH: 6.0 + Math.random() * 2, // 6.0-8.0
      NITROGEN: 20 + Math.random() * 30, // 20-50 ppm
      PHOSPHORUS: 10 + Math.random() * 20, // 10-30 ppm
      POTASSIUM: 100 + Math.random() * 100, // 100-200 ppm
      LIGHT: 20000 + Math.random() * 30000, // 20000-50000 lux
      PRESSURE: 1013 + Math.random() * 20, // 1013-1033 hPa
      WIND_SPEED: Math.random() * 15, // 0-15 m/s
      RAINFALL: Math.random() * 5 // 0-5 mm
    };
    
    const units = {
      TEMPERATURE: '°C',
      HUMIDITY: '%',
      SOIL_MOISTURE: '%',
      PH: 'pH',
      NITROGEN: 'ppm',
      PHOSPHORUS: 'ppm',
      POTASSIUM: 'ppm',
      LIGHT: 'lux',
      PRESSURE: 'hPa',
      WIND_SPEED: 'm/s',
      RAINFALL: 'mm'
    };
    
    return {
      readingId: `reading_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      deviceId: device.deviceId,
      sensorType,
      timestamp: new Date(),
      value: Math.round(baseValues[sensorType] * 100) / 100,
      unit: units[sensorType],
      quality: 'GOOD',
      metadata: {
        batteryLevel: device.batteryLevel,
        signalStrength: device.signalStrength
      }
    };
  }

  private async sendConfiguration(device: IoTDevice): Promise<void> {
    // Simulate sending configuration to device
    console.log(`📤 Sending configuration to ${device.deviceName}`);
  }

  private async performCalibration(device: IoTDevice): Promise<void> {
    // Simulate calibration process
    await new Promise(resolve => setTimeout(resolve, 5000));
  }

  private async checkThresholds(device: IoTDevice, reading: SensorReading): Promise<void> {
    const threshold = device.configuration.thresholds.find(t => t.sensorType === reading.sensorType);
    
    if (threshold && threshold.alertEnabled) {
      let alertLevel: 'WARNING' | 'CRITICAL' | null = null;
      
      if (reading.value < threshold.criticalMin! || reading.value > threshold.criticalMax!) {
        alertLevel = 'CRITICAL';
      } else if (reading.value < threshold.minValue || reading.value > threshold.maxValue) {
        alertLevel = 'WARNING';
      }
      
      if (alertLevel) {
        this.emit('thresholdAlert', {
          deviceId: device.deviceId,
          reading,
          threshold,
          alertLevel
        });
      }
    }
  }

  private updateDeviceHealth(): void {
    for (const [deviceId, device] of this.devices) {
      const health = this.deviceHealth.get(deviceId);
      if (health) {
        // Update health metrics
        const timeSinceLastSeen = Date.now() - device.lastSeen.getTime();
        health.uptime = device.status === 'ONLINE' ? health.uptime + 1/60 : health.uptime; // hours
        
        // Update other metrics based on device activity
        const readings = this.realtimeReadings.get(deviceId) || [];
        const recentReadings = readings.filter(r => Date.now() - r.timestamp.getTime() < 3600000); // last hour
        health.dataTransmissionRate = recentReadings.length;
        
        // Simulate battery drain
        if (device.batteryLevel !== undefined && device.batteryLevel > 0) {
          device.batteryLevel = Math.max(0, device.batteryLevel - 0.01); // 0.01% per minute
          health.batteryDrainRate = 14.4; // 0.01 * 60 * 24 = 14.4% per day
        }
        
        // Update signal quality
        health.signalQuality = (device.signalStrength || 0) / 100;
      }
    }
  }

  private async collectDataFromAllDevices(): Promise<void> {
    const onlineDevices = Array.from(this.devices.values()).filter(d => d.status === 'ONLINE');
    
    for (const device of onlineDevices) {
      // This is handled by individual device data collection
      // This method can be used for batch operations or aggregation
    }
  }

  private getDefaultConfiguration(): DeviceConfiguration {
    return {
      samplingInterval: 300, // 5 minutes
      transmissionInterval: 600, // 10 minutes
      thresholds: [
        {
          sensorType: 'TEMPERATURE',
          minValue: 15,
          maxValue: 35,
          criticalMin: 5,
          criticalMax: 45,
          alertEnabled: true
        },
        {
          sensorType: 'SOIL_MOISTURE',
          minValue: 30,
          maxValue: 80,
          criticalMin: 10,
          criticalMax: 90,
          alertEnabled: true
        }
      ],
      calibration: {
        lastCalibrated: new Date(),
        calibrationCoefficients: {},
        accuracy: 0.95,
        nextCalibrationDue: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
      },
      powerManagement: {
        sleepMode: false,
        wakeupInterval: 3600,
        lowPowerThreshold: 20,
        shutdownThreshold: 5
      }
    };
  }

  private getProtocolForDevice(deviceType: DeviceType): string {
    const protocols = {
      SOIL_MOISTURE_SENSOR: 'LoRaWAN',
      WEATHER_STATION: 'WiFi',
      TEMPERATURE_SENSOR: 'Zigbee',
      HUMIDITY_SENSOR: 'Zigbee',
      PH_SENSOR: 'LoRaWAN',
      NUTRIENT_SENSOR: 'LoRaWAN',
      LIGHT_SENSOR: 'WiFi',
      CAMERA: 'WiFi',
      IRRIGATION_CONTROLLER: 'WiFi',
      PEST_TRAP: 'LoRaWAN',
      WATER_LEVEL_SENSOR: 'LoRaWAN'
    };
    
    return protocols[deviceType] || 'WiFi';
  }
}

// Configuration interface
export interface IoTManagerConfig {
  dataCollectionInterval: number; // milliseconds
  maxDevices: number;
  retryAttempts: number;
  connectionTimeout: number; // milliseconds
  dataRetentionDays: number;
}