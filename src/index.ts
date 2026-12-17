import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { initializeDatabase, closeDatabaseConnections } from './config/database';
import { testOpenAIConnection } from './config/openai';
import { initializeIntelligenceServices } from './config/intelligence';
import conversationRoutes from './routes/conversation';
import intelligenceRoutes from './routes/intelligence';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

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
  res.json({ 
    status: 'OK', 
    message: 'AI Krishi Saathi API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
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
    
    // Initialize database connections
    const dbConnected = await initializeDatabase();
    if (!dbConnected) {
      console.warn('⚠️ Database connection failed - using fallback mode');
    }
    
    // Initialize Smart Farming Intelligence services
    try {
      initializeIntelligenceServices();
      console.log('🧠 Smart Farming Intelligence services initialized');
    } catch (error) {
      console.warn('⚠️ Intelligence services initialization failed - some features may not work:', error);
    }
    
    // Start server
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
      console.log(`📡 API Base URL: http://localhost:${PORT}/api`);
      console.log(`🏥 Health Check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('🛑 Received SIGTERM, shutting down gracefully...');
  await closeDatabaseConnections();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 Received SIGINT, shutting down gracefully...');
  await closeDatabaseConnections();
  process.exit(0);
});

// Start the server
startServer();