/**
 * Service Request Controller (MongoDB: hotel_nosql_db.service_requests)
 * Handles guest service requests independently of MySQL transactions.
 */
const { getServiceRequestsCollection } = require('../config/mongodb');
const { isPositiveInt } = require('../utils/validators');

const VALID_CATEGORIES = ['Housekeeping', 'Room Service', 'Maintenance', 'Concierge', 'Laundry', 'IT Support'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const VALID_STATUSES = ['Pending', 'In Progress', 'Completed', 'Cancelled'];
const REQUEST_ID_REGEX = /^[A-Za-z0-9_-]{3,32}$/;

function generateRequestId() {
  const ts = Date.now().toString().slice(-6);
  const rand = Math.floor(10 + Math.random() * 90);
  return `SR${ts}${rand}`;
}

async function getServiceRequests(req, res, next) {
  try {
    const col = await getServiceRequestsCollection();
    const { status, priority, category, room_no, reservation_id } = req.query;
    const filter = {};

    if (status && VALID_STATUSES.includes(status)) filter.status = status;
    if (priority && VALID_PRIORITIES.includes(priority)) filter.priority = priority;
    if (category && VALID_CATEGORIES.includes(category)) filter.category = category;
    if (room_no !== undefined && room_no !== '') {
      if (!isPositiveInt(room_no)) {
        return res.status(400).json({ success: false, message: 'room_no filter must be a positive integer.' });
      }
      filter.room_no = Number(room_no);
    }
    if (reservation_id !== undefined && reservation_id !== '') {
      if (!isPositiveInt(reservation_id)) {
        return res.status(400).json({ success: false, message: 'reservation_id filter must be a positive integer.' });
      }
      filter.reservation_id = Number(reservation_id);
    }

    const docs = await col
      .find(filter, { projection: { _id: 0 } })
      .sort({ created_at: -1, request_id: -1 })
      .toArray();

    res.json({ success: true, data: docs });
  } catch (err) {
    next(err);
  }
}

async function getServiceRequestById(req, res, next) {
  try {
    const requestId = (req.params.requestId || '').trim();
    if (!REQUEST_ID_REGEX.test(requestId)) {
      return res.status(400).json({ success: false, message: 'Invalid request_id format.' });
    }
    const col = await getServiceRequestsCollection();
    const doc = await col.findOne({ request_id: requestId }, { projection: { _id: 0 } });
    if (!doc) {
      return res.status(404).json({ success: false, message: `Service request ${requestId} not found.` });
    }
    res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

async function createServiceRequest(req, res, next) {
  try {
    const {
      request_id,
      reservation_id,
      room_no,
      category,
      description,
      priority = 'Medium',
      status = 'Pending'
    } = req.body;

    const reqId = request_id ? String(request_id).trim() : generateRequestId();
    if (!REQUEST_ID_REGEX.test(reqId)) {
      return res.status(400).json({ success: false, message: 'request_id must be 3–32 alphanumeric/underscore/hyphen characters.' });
    }
    if (!isPositiveInt(reservation_id)) {
      return res.status(400).json({ success: false, message: 'Valid positive integer reservation_id is required.' });
    }
    if (!isPositiveInt(room_no)) {
      return res.status(400).json({ success: false, message: 'Valid positive integer room_no is required.' });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `category must be one of: ${VALID_CATEGORIES.join(', ')}.`
      });
    }
    const desc = (description || '').trim();
    if (desc.length < 3 || desc.length > 500) {
      return res.status(400).json({ success: false, message: 'description must be between 3 and 500 characters.' });
    }
    if (!VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: `priority must be one of: ${VALID_PRIORITIES.join(', ')}.`
      });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status must be one of: ${VALID_STATUSES.join(', ')}.`
      });
    }

    const now = new Date();
    const doc = {
      request_id: reqId,
      reservation_id: Number(reservation_id),
      room_no: Number(room_no),
      category,
      description: desc,
      priority,
      status,
      created_at: now,
      updated_at: now
    };

    const col = await getServiceRequestsCollection();
    await col.insertOne(doc);

    const { _id, ...cleanDoc } = doc;
    res.status(201).json({
      success: true,
      message: `Service request ${reqId} created successfully.`,
      data: cleanDoc
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: `Service request ${req.body.request_id} already exists.`
      });
    }
    next(err);
  }
}

async function updateServiceRequest(req, res, next) {
  try {
    const requestId = (req.params.requestId || '').trim();
    if (!REQUEST_ID_REGEX.test(requestId)) {
      return res.status(400).json({ success: false, message: 'Invalid request_id format.' });
    }

    const updates = {};
    if (req.body.status !== undefined) {
      if (!VALID_STATUSES.includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          message: `status must be one of: ${VALID_STATUSES.join(', ')}.`
        });
      }
      updates.status = req.body.status;
    }
    if (req.body.priority !== undefined) {
      if (!VALID_PRIORITIES.includes(req.body.priority)) {
        return res.status(400).json({
          success: false,
          message: `priority must be one of: ${VALID_PRIORITIES.join(', ')}.`
        });
      }
      updates.priority = req.body.priority;
    }
    if (req.body.category !== undefined) {
      if (!VALID_CATEGORIES.includes(req.body.category)) {
        return res.status(400).json({
          success: false,
          message: `category must be one of: ${VALID_CATEGORIES.join(', ')}.`
        });
      }
      updates.category = req.body.category;
    }
    if (req.body.description !== undefined) {
      const desc = String(req.body.description).trim();
      if (desc.length < 3 || desc.length > 500) {
        return res.status(400).json({ success: false, message: 'description must be between 3 and 500 characters.' });
      }
      updates.description = desc;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'At least one updatable field (status, priority, category, description) is required.' });
    }
    updates.updated_at = new Date();

    const col = await getServiceRequestsCollection();
    const result = await col.findOneAndUpdate(
      { request_id: requestId },
      { $set: updates },
      { returnDocument: 'after', projection: { _id: 0 } }
    );

    if (!result) {
      return res.status(404).json({ success: false, message: `Service request ${requestId} not found.` });
    }

    res.json({
      success: true,
      message: `Service request ${requestId} updated successfully.`,
      data: result
    });
  } catch (err) {
    next(err);
  }
}

async function deleteServiceRequest(req, res, next) {
  try {
    const requestId = (req.params.requestId || '').trim();
    if (!REQUEST_ID_REGEX.test(requestId)) {
      return res.status(400).json({ success: false, message: 'Invalid request_id format.' });
    }

    const col = await getServiceRequestsCollection();
    const result = await col.deleteOne({ request_id: requestId });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: `Service request ${requestId} not found.` });
    }

    res.json({
      success: true,
      message: `Service request ${requestId} deleted successfully.`
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  VALID_CATEGORIES,
  VALID_PRIORITIES,
  VALID_STATUSES,
  getServiceRequests,
  getServiceRequestById,
  createServiceRequest,
  updateServiceRequest,
  deleteServiceRequest
};
