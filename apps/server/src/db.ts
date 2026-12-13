import { mkdirSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';

let memory: { stop: () => Promise<boolean> } | undefined;

const LOCAL = 'mongodb://127.0.0.1:27017/demoresto';

async function reachable(uri: string) {
  const conn = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 1500 });
  try {
    await conn.asPromise();
    return true;
  } catch {
    return false;
  } finally {
    await conn.close().catch(() => {});
  }
}

/**
 * Picks the database in this order:
 *  1. MONGODB_URI, when set (a local mongod or Atlas);
 *  2. a MongoDB already running on this machine (127.0.0.1:27017, database "demoresto");
 *  3. an embedded MongoDB kept in ./.data/mongo. Its first start downloads MongoDB once (large).
 */
export async function connectDb(): Promise<string> {
  let uri = process.env.MONGODB_URI;
  if (!uri && (await reachable(LOCAL))) uri = LOCAL;
  if (!uri) {
    console.log('No MongoDB found on this machine; starting the embedded one (first run downloads it)…');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.resolve(process.env.DATA_DIR ?? '.data', 'mongo');
    mkdirSync(dbPath, { recursive: true });
    const server = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger', port: Number(process.env.MONGO_PORT ?? 27027) },
    });
    memory = server;
    uri = server.getUri('demoresto');
  }
  await mongoose.connect(uri);
  return uri.replace(/\/\/[^@]*@/, '//***@');
}

export async function closeDb() {
  await mongoose.disconnect();
  await memory?.stop();
}
