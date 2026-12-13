const { pool } = require('../config/db');
const { isValidEmail, isValidPhone, isPositiveInt } = require('../utils/validators');

async function getCustomers(req, res, next) {
  try {
    const search = (req.query.search || '').trim();
    let sql = `
      SELECT c.customer_id, c.name, c.phone, c.email,
             COUNT(r.res_id) AS total_reservations
      FROM Customer c
      LEFT JOIN Reservation r ON c.customer_id = r.customer_id
    `;
    const params = [];

    if (search) {
      sql += ' WHERE c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?';
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern);
    }

    sql += ' GROUP BY c.customer_id, c.name, c.phone, c.email ORDER BY c.customer_id DESC';
    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function getCustomerById(req, res, next) {
  try {
    const customerId = Number(req.params.id);
    if (!isPositiveInt(customerId)) {
      return res.status(400).json({ success: false, message: 'Invalid customer ID.' });
    }

    const [customers] = await pool.query(
      'SELECT customer_id, name, phone, email FROM Customer WHERE customer_id = ?',
      [customerId]
    );
    if (customers.length === 0) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const [history] = await pool.query(
      `SELECT r.res_id, r.room_no, rt.type_name, r.check_in, r.check_out,
              DATEDIFF(r.check_out, r.check_in) AS total_nights,
              (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_bill,
              r.status
       FROM Reservation r
       INNER JOIN Room rm ON r.room_no = rm.room_no
       INNER JOIN RoomType rt ON rm.type_id = rt.type_id
       WHERE r.customer_id = ?
       ORDER BY r.check_in DESC`,
      [customerId]
    );

    res.json({ success: true, data: { ...customers[0], reservations: history } });
  } catch (err) {
    next(err);
  }
}

async function createCustomer(req, res, next) {
  try {
    const name = (req.body.name || '').trim();
    const phone = (req.body.phone || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ success: false, message: 'Customer name must be between 2 and 100 characters.' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ success: false, message: 'Valid phone number (7–15 digits) is required.' });
    }
    if (!isValidEmail(email) || email.length > 100) {
      return res.status(400).json({ success: false, message: 'Valid email address (max 100 chars) is required.' });
    }

    const [result] = await pool.query(
      'INSERT INTO Customer (name, phone, email) VALUES (?, ?, ?)',
      [name, phone, email]
    );

    const [created] = await pool.query(
      'SELECT customer_id, name, phone, email FROM Customer WHERE customer_id = ?',
      [result.insertId]
    );

    res.status(201).json({ success: true, message: 'Customer registered successfully.', data: created[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'A customer with this phone number or email already exists.'
      });
    }
    next(err);
  }
}

async function updateCustomer(req, res, next) {
  try {
    const customerId = Number(req.params.id);
    const name = (req.body.name || '').trim();
    const phone = (req.body.phone || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();

    if (!isPositiveInt(customerId)) {
      return res.status(400).json({ success: false, message: 'Invalid customer ID.' });
    }
    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ success: false, message: 'Customer name must be between 2 and 100 characters.' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ success: false, message: 'Valid phone number is required.' });
    }
    if (!isValidEmail(email) || email.length > 100) {
      return res.status(400).json({ success: false, message: 'Valid email address (max 100 chars) is required.' });
    }

    const [result] = await pool.query(
      'UPDATE Customer SET name = ?, phone = ?, email = ? WHERE customer_id = ?',
      [name, phone, email, customerId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    res.json({
      success: true,
      message: 'Customer updated successfully.',
      data: { customer_id: customerId, name, phone, email }
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'Another customer already uses that phone number or email.'
      });
    }
    next(err);
  }
}

module.exports = {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer
};
