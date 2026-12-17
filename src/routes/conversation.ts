import express from 'express';
import { ConversationService } from '../services/ConversationService';
import { AIProcessorService } from '../services/AIProcessorService';
import { Message, FarmerContext } from '../types';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();
const conversationService = new ConversationService();
const aiProcessor = new AIProcessorService();

// Start a new conversation
router.post('/start', async (req, res) => {
  try {
    const { farmerId, language = 'english' } = req.body;

    if (!farmerId) {
      return res.status(400).json({ error: 'farmerId is required' });
    }

    const session = conversationService.startConversation(farmerId, language);
    
    res.json({
      success: true,
      session: {
        id: session.id,
        farmerId: session.farmerId,
        language: session.language,
        startTime: session.startTime,
      },
      message: language === 'hindi' 
        ? 'नमस्ते! मैं आपका कृषि सहायक हूं। आप मुझसे खेती के बारे में कुछ भी पूछ सकते हैं।'
        : 'Hello! I am your agricultural assistant. You can ask me anything about farming.',
    });
  } catch (error) {
    console.error('Error starting conversation:', error);
    res.status(500).json({ error: 'Failed to start conversation' });
  }
});

// Send a message in conversation
router.post('/:sessionId/message', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { content, type = 'text', farmerId } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Message content is required' });
    }

    // Create message object
    const message: Message = {
      id: uuidv4(),
      type,
      content,
      timestamp: new Date(),
      language: 'english', // Will be detected/specified later
    };

    // Get farmer context (mock for now)
    const farmerContext: FarmerContext = {
      farmerId: farmerId || 'unknown',
      location: {
        latitude: 28.6139,
        longitude: 77.2090,
        district: 'New Delhi',
        state: 'Delhi',
        country: 'India',
        timezone: 'Asia/Kolkata',
      },
      crops: [
        {
          id: 'crop1',
          type: 'wheat',
          variety: 'HD-2967',
          plantingDate: new Date('2023-11-15'),
          expectedHarvestDate: new Date('2024-04-15'),
          area: 2.5,
          currentStage: 'tillering',
        },
      ],
      farmSize: 5,
      currentSeason: 'rabi',
      recentActivities: [],
      preferences: {
        language: 'english',
        voiceEnabled: false,
        notificationSettings: {
          pushEnabled: true,
          smsEnabled: true,
          emailEnabled: false,
          quietHours: { start: '22:00', end: '06:00' },
        },
        advisoryStyle: 'detailed',
      },
      conversationHistory: {
        recentTopics: [],
        commonQuestions: [],
        farmerExpertise: 'beginner',
        preferredAdviceStyle: 'detailed',
      },
    };

    // Process message with AI
    const aiResponse = await aiProcessor.processQuery(content, farmerContext);
    
    // Send response through conversation service
    const response = await conversationService.sendMessage(sessionId, message);
    
    // Combine AI response with conversation response
    const finalResponse = {
      ...response,
      content: aiResponse.response,
      confidence: aiResponse.confidence,
      sources: aiResponse.sources,
      actionItems: aiResponse.actionItems,
      followUpSuggestions: aiResponse.followUpQuestions,
    };

    res.json({
      success: true,
      response: finalResponse,
      sessionInfo: {
        sessionId,
        messageCount: conversationService.getSession(sessionId)?.messageCount || 0,
      },
    });
  } catch (error) {
    console.error('Error processing message:', error);
    res.status(500).json({ 
      error: 'Failed to process message',
      fallbackResponse: 'I apologize, but I encountered an error. Please try asking your question again.',
    });
  }
});

// Get conversation history
router.get('/:farmerId/history', async (req, res) => {
  try {
    const { farmerId } = req.params;
    const { limit = 10 } = req.query;

    const history = conversationService.getHistory(farmerId, Number(limit));
    
    res.json({
      success: true,
      history,
      count: history.length,
    });
  } catch (error) {
    console.error('Error getting conversation history:', error);
    res.status(500).json({ error: 'Failed to retrieve conversation history' });
  }
});

// End conversation
router.post('/:sessionId/end', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    conversationService.endConversation(sessionId);
    
    res.json({
      success: true,
      message: 'Conversation ended successfully',
    });
  } catch (error) {
    console.error('Error ending conversation:', error);
    res.status(500).json({ error: 'Failed to end conversation' });
  }
});

// Get system status
router.get('/status', (req, res) => {
  res.json({
    success: true,
    activeConversations: conversationService.getActiveSessionCount(),
    timestamp: new Date().toISOString(),
  });
});

export default router;