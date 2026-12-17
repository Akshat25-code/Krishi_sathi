# AI Krishi Saathi 🌾

AI-powered agricultural assistant for Indian farmers, built for the NxtWave x OpenAI Buildathon.

## Features

- **AI-Powered Advisory**: Natural language conversations with agricultural AI assistant
- **Crop Health Diagnostics**: Image-based disease and pest identification
- **Weather Intelligence**: Real-time weather data and farming recommendations
- **Market Price Intelligence**: Crop prices and selling optimization
- **Crop Calendar & Smart Reminders**: Personalized farming schedules
- **Fertilizer & Input Calculator**: AI-powered input recommendations
- **Emergency SOS Feature**: Quick access to urgent agricultural support

## Quick Start

### Prerequisites

- Node.js 18+ 
- PostgreSQL (optional for basic demo)
- Redis (optional for basic demo)
- OpenAI API Key

### Installation

1. **Clone and install dependencies:**
```bash
git clone <your-repo>
cd ai-krishi-saathi
npm install
```

2. **Set up environment variables:**
```bash
cp .env.example .env
# Edit .env and add your OpenAI API key
```

3. **Start the development server:**
```bash
npm run dev
```

The API will be running at `http://localhost:3000`

### Test the API

1. **Health Check:**
```bash
curl http://localhost:3000/health
```

2. **Start a conversation:**
```bash
curl -X POST http://localhost:3000/api/conversation/start \
  -H "Content-Type: application/json" \
  -d '{"farmerId": "farmer123", "language": "english"}'
```

3. **Send a message:**
```bash
curl -X POST http://localhost:3000/api/conversation/{sessionId}/message \
  -H "Content-Type: application/json" \
  -d '{"content": "What should I do for wheat crop in winter?", "farmerId": "farmer123"}'
```

## API Endpoints

### Conversation API
- `POST /api/conversation/start` - Start new conversation
- `POST /api/conversation/:sessionId/message` - Send message
- `GET /api/conversation/:farmerId/history` - Get conversation history
- `POST /api/conversation/:sessionId/end` - End conversation
- `GET /api/conversation/status` - Get system status

## Project Structure

```
src/
├── config/          # Configuration files
├── services/        # Business logic services
├── routes/          # API route handlers
├── types/           # TypeScript type definitions
└── index.ts         # Main application entry point
```

## Development

### Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm test` - Run tests

### Environment Variables

```env
# Required
OPENAI_API_KEY=your_openai_api_key_here

# Optional (for full functionality)
DATABASE_URL=postgresql://username:password@localhost:5432/krishi_saathi
REDIS_URL=redis://localhost:6379
```

## Demo Features

Currently implemented:
- ✅ AI-powered agricultural conversations
- ✅ Multi-language support (Hindi/English)
- ✅ Farmer context awareness
- ✅ Action item extraction
- ✅ Follow-up question generation

Coming next:
- 🔄 Crop health image analysis
- 🔄 Weather integration
- 🔄 Market price data
- 🔄 Database persistence

## Architecture

The application follows a microservices architecture with:

- **Express.js** API server
- **OpenAI GPT-4** for AI conversations
- **PostgreSQL** for data persistence
- **Redis** for caching and sessions
- **TypeScript** for type safety

## Contributing

This project is built for the NxtWave x OpenAI Buildathon. 

## License

MIT License - see LICENSE file for details.

---

Built with ❤️ for Indian farmers 🇮🇳