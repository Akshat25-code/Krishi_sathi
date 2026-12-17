// Jest setup file for MarketForecaster tests
// This file is run before each test file

// Mock console methods to reduce noise during testing
global.console = {
  ...console,
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
};

// Set up test environment
process.env.NODE_ENV = 'test';