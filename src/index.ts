import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {
  closeDatabaseConnections,
  getDatabaseReadiness,
  initializeDatabase,
} from './config/database';
import { testOpenAIConnection } from './config/openai';
import {
  destroyIntelligenceServices,
  initializeIntelligenceServices,
} from './config/intelligence';
import conversationRoutes from './routes/conversation';
import intelligenceRoutes from './routes/intelligence';

const app = express();
export { app };
const PORT = process.env.PORT || 3000;
let server: http.Server | null = null;
let isShuttingDown = false;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/conversation', conversationRoutes);
app.use('/api/intelligence', intelligenceRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  const readiness = getDatabaseReadiness();
  const requireDatabase = process.env.REQUIRE_DATABASE !== 'false';
  const isHealthy = readiness.postgres.connected && readiness.postgres.migrated;
  const httpStatus = !requireDatabase || isHealthy ? 200 : 503;

  res.status(httpStatus).json({
    status: isHealthy ? (readiness.redis.connected ? 'OK' : 'DEGRADED') : 'UNAVAILABLE',
    message: 'AI Krishi Saathi API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    dependencies: {
      postgres: readiness.postgres,
      redis: readiness.redis,
    },
  });
});

// API info endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'AI Krishi Saathi API',
    version: '1.0.0',
    description: 'AI-powered agricultural assistant for Indian farmers',
    endpoints: {
      conversation: '/api/conversation',
      intelligence: '/api/intelligence',
      health: '/health',
    },
    features: [
      'AI-Powered Advisory',
      'Smart Farming Intelligence',
      'Crop Health Diagnostics',
      'Weather Intelligence',
      'Market Price Intelligence',
      'Crop Calendar & Smart Reminders',
      'Fertilizer & Input Calculator',
      'Emergency SOS Feature'
    ]
  });
});

// Initialize and start server
async function startServer() {
  try {
    console.log('🌾 Starting AI Krishi Saathi API...');
    
    // Test OpenAI connection
    const openaiConnected = await testOpenAIConnection();
    if (!openaiConnected) {
      console.warn('⚠️ OpenAI connection failed - some features may not work');
    }
    
    // Initialize database connections and schema migrations
    const dbInit = await initializeDatabase();
    const requireDatabase = process.env.REQUIRE_DATABASE !== 'false';

    if (!dbInit.postgresReady) {
      if (requireDatabase) {
        throw new Error(
          `PostgreSQL readiness check failed: ${dbInit.readiness.postgres.error || 'unknown error'}`
        );
      }
      console.warn(
        `⚠️ PostgreSQL unavailable (REQUIRE_DATABASE=false fallback mode): ${dbInit.readiness.postgres.error || 'unknown error'}`
      );
    }

    if (!dbInit.redisReady) {
      console.warn(
        `⚠️ Redis cache unavailable (${dbInit.readiness.redis.error || 'not connected'}) — continuing with PostgreSQL`
      );
    }
    
    // Initialize Smart Farming Intelligence services
    try {
      initializeIntelligenceServices();
      console.log('🧠 Smart Farming Intelligence services initialized');
    } catch (error) {
      console.warn('⚠️ Intelligence services initialization failed - some features may not work:', error);
    }
    
    // Start server
    server = app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
      console.log(`📡 API Base URL: http://localhost:${PORT}/api`);
      console.log(`🏥 Health Check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    await closeDatabaseConnections();
    process.exit(1);
  }
}

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`🛑 Received ${signal}, shutting down gracefully...`);

  if (server) {
    const activeServer = server;
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(() => {
        console.warn('⚠️ HTTP server close timed out, forcing connection termination');
        if (typeof activeServer.closeAllConnections === 'function') {
          activeServer.closeAllConnections();
        }
        resolve();
      }, 5000);
      timeout.unref();

      activeServer.close((err) => {
        clearTimeout(timeout);
        if (err) {
          console.error('❌ Error closing HTTP server:', err);
        } else {
          console.log('✅ HTTP server closed');
        }
        resolve();
      });
    });
    server = null;
  }

  destroyIntelligenceServices();
  await closeDatabaseConnections();
  process.exit(0);
}

if (require.main === module) {
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });

  startServer();
}