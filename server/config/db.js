const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

let embeddedMongoServer = null;

function resolveMongoUri() {
  if (process.env.MONGODB_URI) {
    let uri = process.env.MONGODB_URI.trim();
    if (process.env.MONGODB_PASSWORD && uri.includes('YOUR_NEW_PASSWORD')) {
      uri = uri.replace('YOUR_NEW_PASSWORD', encodeURIComponent(process.env.MONGODB_PASSWORD));
    }
    return uri;
  }
  return '';
}

async function connectDB() {
  const uri = resolveMongoUri();
  const allowFallback = String(process.env.ALLOW_EMBEDDED_DB_FALLBACK || 'false').toLowerCase() === 'true';

  if (uri && !uri.includes('YOUR_NEW_PASSWORD')) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 8000,
      });
      console.log('MongoDB Atlas connected successfully');
      return { mode: 'atlas', uri };
    } catch (err) {
      if (!allowFallback) {
        console.error('MongoDB connection failed:', err.message);
        throw err;
      }
      console.warn(`MongoDB Atlas not reachable (${err.message}).`);
    }
  } else if (!allowFallback) {
    throw new Error('MONGODB_URI is not configured with a valid password in server/.env');
  } else {
    console.warn('MONGODB_URI still contains placeholder password (YOUR_NEW_PASSWORD).');
  }

  console.warn('Starting embedded local MongoDB fallback for development...');

    const { MongoMemoryServer } = require('mongodb-memory-server');
    const dbPath = path.join(__dirname, '..', 'data', 'mongodb');
    fs.mkdirSync(dbPath, { recursive: true });

    embeddedMongoServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'employee_management',
        dbPath,
        storageEngine: 'wiredTiger',
        launchTimeout: 60000,
      },
    });

    const embeddedUri = embeddedMongoServer.getUri('employee_management');
    await mongoose.connect(embeddedUri);
    console.log(`Embedded MongoDB connected (data persisted in ${dbPath})`);
    return { mode: 'embedded', uri: embeddedUri };
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (embeddedMongoServer) {
    await embeddedMongoServer.stop();
    embeddedMongoServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
