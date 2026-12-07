/**
 * Migrates all local embedded MongoDB data (server/data/mongodb)
 * into the target MongoDB Atlas URI configured in server/.env.
 *
 * Usage:
 *   1. Stop the running dev server (so embedded DB files are unlocked).
 *   2. Put your real MongoDB Atlas password in server/.env.
 *   3. Run: npm run migrate:atlas
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const { MongoMemoryServer } = require('mongodb-memory-server');

function resolveTargetUri() {
  let uri = String(process.env.MONGODB_URI || '').trim();
  if (process.env.MONGODB_PASSWORD && uri.includes('YOUR_NEW_PASSWORD')) {
    uri = uri.replace('YOUR_NEW_PASSWORD', encodeURIComponent(process.env.MONGODB_PASSWORD));
  }
  return uri;
}

async function migrate() {
  const targetUri = resolveTargetUri();
  if (!targetUri || targetUri.includes('YOUR_NEW_PASSWORD')) {
    console.error(
      'Error: Please replace YOUR_NEW_PASSWORD with your real MongoDB Atlas password in server/.env first.'
    );
    process.exit(1);
  }

  const dbPath = path.join(__dirname, '..', 'data', 'mongodb');
  if (!fs.existsSync(dbPath)) {
    console.log('No local embedded MongoDB data folder found. Nothing to migrate.');
    process.exit(0);
  }

  console.log('1/3 Opening local database...');
  const localServer = await MongoMemoryServer.create({
    instance: {
      dbName: 'employee_management',
      dbPath,
      storageEngine: 'wiredTiger',
      launchTimeout: 60000,
    },
  });

  const localConn = await mongoose
    .createConnection(localServer.getUri('employee_management'))
    .asPromise();

  console.log('2/3 Connecting to MongoDB Atlas...');
  const atlasConn = await mongoose
    .createConnection(targetUri, { serverSelectionTimeoutMS: 10000 })
    .asPromise();

  const collections = ['admins', 'employees', 'attendances', 'worklogs'];
  console.log('3/3 Migrating collections...');

  for (const name of collections) {
    const localCol = localConn.db.collection(name);
    const docs = await localCol.find({}).toArray();
    if (docs.length === 0) {
      console.log(`  - ${name}: 0 documents (skipped)`);
      continue;
    }

    const atlasCol = atlasConn.db.collection(name);
    const ops = docs.map((doc) => ({
      replaceOne: {
        filter: { _id: doc._id },
        replacement: doc,
        upsert: true,
      },
    }));
    await atlasCol.bulkWrite(ops);
    console.log(`  - ${name}: ${docs.length} document(s) migrated`);
  }

  await localConn.close();
  await atlasConn.close();
  await localServer.stop();
  console.log('Migration complete! All data is now in your MongoDB Atlas database.');
}

migrate().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
