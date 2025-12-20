// Middleware under test - require ensureConnected at call time so tests can mock the module
const dbMiddleware = async (req, res, next) => {
  try {
    const { ensureConnected } = require('../utils/dbConnector');
    await ensureConnected();
    return next();
  } catch (err) {
    return res.status(503).json({ status: 'error', message: 'Database unavailable' });
  }
};

describe('DB connect middleware', () => {
  let req, res, next;

  beforeEach(() => {
    req = {};
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    next = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
    jest.resetModules();
  });

  test('returns 503 when ensureConnected rejects', async () => {
    // Mock ensureConnected to throw
    jest.mock('../utils/dbConnector', () => ({
      ensureConnected: jest.fn().mockRejectedValue(new Error('connection failed'))
    }));

    // Re-require middleware with mocked module
    const { ensureConnected: mockedEnsure } = require('../utils/dbConnector');

    // Run middleware
    await dbMiddleware(req, res, next);

    expect(mockedEnsure).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ status: 'error', message: 'Database unavailable' });
    expect(next).not.toHaveBeenCalled();
  });

  test('proceeds when ensureConnected resolves', async () => {
    // Mock ensureConnected to resolve
    jest.mock('../utils/dbConnector', () => ({
      ensureConnected: jest.fn().mockResolvedValue()
    }));

    const { ensureConnected: mockedEnsure } = require('../utils/dbConnector');

    await dbMiddleware(req, res, next);

    expect(mockedEnsure).toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});