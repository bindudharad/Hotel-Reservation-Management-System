const express = require('express');
const roomCtrl = require('../controllers/roomController');
const customerCtrl = require('../controllers/customerController');
const reservationCtrl = require('../controllers/reservationController');
const reportCtrl = require('../controllers/reportController');
const serviceReqCtrl = require('../controllers/serviceRequestController');
const dbOpsCtrl = require('../controllers/dbOperationsController');
const authCtrl = require('../controllers/authController');
const customerPortalCtrl = require('../controllers/customerPortalController');
const { checkMysqlHealth } = require('../config/db');
const { checkMongoHealth } = require('../config/mongodb');
const {
  requireAuth,
  requireRole,
  requireCsrf,
  loginRateLimiter
} = require('../middleware/authMiddleware');

const router = express.Router();

// ============================================================================
// PUBLIC ROUTES (No authentication required; zero customer PII or private metrics)
// ============================================================================
router.get('/health', (req, res) => {
  res.json({ success: true, status: 'ok', service: 'Hotel Reservation Management API' });
});

router.get('/public/overview', roomCtrl.getPublicOverview);
router.get('/room-types', roomCtrl.getRoomTypes);
router.get('/rooms', roomCtrl.getRooms);

// Authentication
router.get('/auth/demo-autofill', authCtrl.getDemoAutofill);
router.post('/auth/login', loginRateLimiter, authCtrl.login);
router.post('/auth/register', loginRateLimiter, authCtrl.register);
router.post('/auth/logout', authCtrl.logout);
router.get('/auth/me', requireAuth, authCtrl.getMe);

// ============================================================================
// CUSTOMER PORTAL ROUTES (Authenticated CUSTOMER only, strictly scoped to self)
// ============================================================================
const customerAuth = [requireAuth, requireRole('CUSTOMER')];
const customerWrite = [requireAuth, requireRole('CUSTOMER'), requireCsrf];

router.get('/customer/dashboard', ...customerAuth, customerPortalCtrl.getMyDashboard);
router.get('/customer/reservations', ...customerAuth, customerPortalCtrl.getMyReservations);
router.post('/customer/reservations', ...customerWrite, customerPortalCtrl.createMyReservation);
router.patch('/customer/reservations/:id/cancel', ...customerWrite, customerPortalCtrl.cancelMyReservation);
router.get('/customer/invoices', ...customerAuth, customerPortalCtrl.getMyInvoices);
router.get('/customer/invoices/:id', ...customerAuth, customerPortalCtrl.getMyInvoiceById);
router.get('/customer/profile', ...customerAuth, customerPortalCtrl.getMyProfile);
router.put('/customer/profile', ...customerWrite, customerPortalCtrl.updateMyProfile);
router.get('/customer/service-requests', ...customerAuth, customerPortalCtrl.getMyServiceRequests);
router.post('/customer/service-requests', ...customerWrite, customerPortalCtrl.createMyServiceRequest);

// ============================================================================
// SHARED AUTHENTICATED ROUTES (OWNER full access; CUSTOMER strictly own records)
// ============================================================================
router.post('/reservations', requireAuth, requireRole('OWNER', 'CUSTOMER'), requireCsrf, reservationCtrl.createReservation);
router.patch('/reservations/:id/cancel', requireAuth, requireRole('OWNER', 'CUSTOMER'), requireCsrf, reservationCtrl.cancelReservation);
router.get('/reservations/:id/bill', requireAuth, requireRole('OWNER', 'CUSTOMER'), reservationCtrl.getBillByReservation);

// ============================================================================
// OWNER-ONLY ROUTES (Strictly reject CUSTOMER with 403 Forbidden)
// ============================================================================
const ownerAuth = [requireAuth, requireRole('OWNER')];
const ownerWrite = [requireAuth, requireRole('OWNER'), requireCsrf];

router.get('/health/databases', ...ownerAuth, async (req, res) => {
  const [mysql, mongodb] = await Promise.all([checkMysqlHealth(), checkMongoHealth()]);
  const overallOk = mysql.status === 'connected' && mongodb.status === 'connected';
  res.json({
    success: true,
    status: overallOk ? 'ok' : 'degraded',
    data: { mysql, mongodb }
  });
});

// Room Types & Room Management
router.patch('/room-types/:typeId', ...ownerWrite, roomCtrl.updateRoomTypePrice);
router.post('/rooms', ...ownerWrite, roomCtrl.createRoom);
router.put('/rooms/:roomNo', ...ownerWrite, roomCtrl.updateRoom);
router.patch('/rooms/:roomNo/status', ...ownerWrite, roomCtrl.updateRoomStatus);

// Customer Directory Management
router.get('/customers', ...ownerAuth, customerCtrl.getCustomers);
router.get('/customers/:id', ...ownerAuth, customerCtrl.getCustomerById);
router.post('/customers', ...ownerWrite, customerCtrl.createCustomer);
router.put('/customers/:id', ...ownerWrite, customerCtrl.updateCustomer);

// Reservation Management & Lifecycle
router.get('/reservations', ...ownerAuth, reservationCtrl.getReservations);
router.patch('/reservations/:id/check-in', ...ownerWrite, reservationCtrl.checkInReservation);
router.patch('/reservations/:id/check-out', ...ownerWrite, reservationCtrl.checkOutReservation);

// Dashboard, Billing Ledger & SQL Reports
router.get('/dashboard', ...ownerAuth, reportCtrl.getDashboardSummary);
router.get('/billing', ...ownerAuth, reportCtrl.getBillingList);
router.get('/reports', ...ownerAuth, reportCtrl.getReports);

// MongoDB Service Requests (Owner Management)
router.get('/service-requests', ...ownerAuth, serviceReqCtrl.getServiceRequests);
router.get('/service-requests/:requestId', ...ownerAuth, serviceReqCtrl.getServiceRequestById);
router.post('/service-requests', ...ownerWrite, serviceReqCtrl.createServiceRequest);
router.patch('/service-requests/:requestId', ...ownerWrite, serviceReqCtrl.updateServiceRequest);
router.delete('/service-requests/:requestId', ...ownerWrite, serviceReqCtrl.deleteServiceRequest);

// Predefined DBMS Operations Demonstration (Owner Only)
router.get('/db-operations/catalog', ...ownerAuth, dbOpsCtrl.getOperationsCatalog);
router.post('/db-operations/execute', ...ownerWrite, dbOpsCtrl.executeOperation);

module.exports = router;
