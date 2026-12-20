const { MongoClient } = require('mongodb');
let connection;

async function collection() {
  if (!process.env.MONGODB_URI) return null;
  if (!connection) {
    const client = new MongoClient(process.env.MONGODB_URI, {
      maxPoolSize: 5, serverSelectionTimeoutMS: 3000, socketTimeoutMS: 4000
    });
    connection = client.connect().catch(error => {
      connection = undefined;
      throw error;
    });
  }
  return (await connection).db('medexplain').collection('explanations');
}
module.exports = collection;
