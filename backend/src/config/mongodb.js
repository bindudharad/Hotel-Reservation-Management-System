/**
 * Backend wrapper for the independent MongoDB connection lifecycle.
 * Keeps MySQL (db.js) and MongoDB (mongodb.js) completely decoupled.
 */
const mongo = require('../../../mongodb/connection');

module.exports = {
  SERVICE_REQUESTS_COLLECTION: mongo.SERVICE_REQUESTS_COLLECTION,
  getMongoConfig: mongo.getMongoConfig,
  connectMongo: mongo.connectMongo,
  getServiceRequestsCollection: mongo.getServiceRequestsCollection,
  checkMongoHealth: mongo.checkMongoHealth,
  closeMongo: mongo.closeMongo
};
