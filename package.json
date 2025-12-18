const mongoose = require('mongoose');

// Prevent concurrent connect calls
let connectPromise = null;

async function ensureConnected() {
  // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    return Promise.resolve();
  }
  if (connectPromise) return connectPromise;

  const uri = process.env.MONGODB_CONNECTION_STRING || process.env.MONGODB_URI || process.env.MONGODB_CONNECTION;
  if (!uri) {
    throw new Error('MONGODB_CONNECTION_STRING (or MONGODB_URI) is not set');
  }

  const opts = {
    serverSelectionTimeoutMS: parseInt(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS || '30000', 10),
    connectTimeoutMS: parseInt(process.env.MONGODB_CONNECT_TIMEOUT_MS || '30000', 10),
    socketTimeoutMS: parseInt(process.env.MONGODB_SOCKET_TIMEOUT_MS || '45000', 10),
    family: 4
  };

  connectPromise = mongoose.connect(uri, opts)
    .then(() => {
      console.log('dbConnector: connected to MongoDB');
      connectPromise = null;
    })
    .catch((err) => {
      console.error('dbConnector: connection failed:', err && err.message);
      connectPromise = null;
      throw err;
    });

  return connectPromise;
}

module.exports = { ensureConnected };