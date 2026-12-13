const express = require('express');
const roomCtrl = require('../controllers/roomController');
const customerCtrl = require('../controllers/customerController');
const reservationCtrl = require('../controllers/reservationController');
const reportCtrl = require('../controllers/reportController');

const router = express.Router();

// Health check
router.get('/health', (req, res) => {
  res.json({ success: true, status: 'ok', service: 'Hotel Reservation Management API' });
});

// Room Types & Rooms
router.get('/room-types', roomCtrl.getRoomTypes);
router.get('/rooms', roomCtrl.getRooms);
router.post('/rooms', roomCtrl.createRoom);
router.patch('/rooms/:roomNo/status', roomCtrl.updateRoomStatus);

// Customers
router.get('/customers', customerCtrl.getCustomers);
router.get('/customers/:id', customerCtrl.getCustomerById);
router.post('/customers', customerCtrl.createCustomer);
router.put('/customers/:id', customerCtrl.updateCustomer);

// Reservations & Billing
router.get('/reservations', reservationCtrl.getReservations);
router.post('/reservations', reservationCtrl.createReservation);
router.patch('/reservations/:id/cancel', reservationCtrl.cancelReservation);
router.get('/reservations/:id/bill', reservationCtrl.getBillByReservation);

// Dashboard, Billing List & Reports
router.get('/dashboard', reportCtrl.getDashboardSummary);
router.get('/billing', reportCtrl.getBillingList);
router.get('/reports', reportCtrl.getReports);

module.exports = router;
