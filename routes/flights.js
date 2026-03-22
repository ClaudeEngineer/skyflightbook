const express = require('express');
const router  = express.Router();
const Flight  = require('../models/Flight');
const { protect, admin } = require('../middleware/auth');


// ==============================
// 🔍 SEARCH FLIGHTS
// ==============================
// GET /api/flights/search
router.get('/search', async (req, res) => {
  try {
    let { from, to, date, passengers = 1, seatClass = 'economy' } = req.query;

    // ✅ sanitize inputs
    passengers = parseInt(passengers) || 1;
    seatClass = seatClass.toLowerCase();

    const query = {
      status: { $ne: 'cancelled' }
    };

    // ✅ Exact match (NO regex bug)
    if (from) query['from.code'] = from.toUpperCase().trim();
    if (to)   query['to.code']   = to.toUpperCase().trim();

    // ✅ Date filter (full day safe)
    if (date) {
      const start = new Date(date);
      const end   = new Date(date);
      end.setDate(end.getDate() + 1);

      query.departureTime = {
        $gte: start,
        $lt: end
      };
    }

    // ✅ Seat availability
    query[`seats.${seatClass}.available`] = { $gte: passengers };

    // 🔥 DEBUG (check terminal)
    console.log("SEARCH QUERY:", query);

    const flights = await Flight.find(query).sort({ departureTime: 1 });

    if (flights.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        message: "No flights found",
        data: []
      });
    }

    res.status(200).json({
      success: true,
      count: flights.length,
      data: flights
    });

  } catch (err) {
    console.error("SEARCH ERROR:", err);
    res.status(500).json({
      success: false,
      message: "Server Error",
      error: err.message
    });
  }
});


// ==============================
// 🔥 POPULAR FLIGHTS
// ==============================
// GET /api/flights/popular
router.get('/popular', async (req, res) => {
  try {
    const flights = await Flight.find({ status: 'scheduled' })
      .sort({ rating: -1 })
      .limit(6);

    res.json({
      success: true,
      data: flights
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


// ==============================
// 🎟️ VALIDATE DISCOUNT
// ==============================
// POST /api/flights/validate-discount
router.post('/validate-discount', async (req, res) => {
  try {
    const { flightId, code } = req.body;

    const flight = await Flight.findById(flightId);
    if (!flight) {
      return res.status(404).json({ message: 'Flight not found' });
    }

    const discount = flight.discounts.find(d =>
      d.code === code.toUpperCase() &&
      new Date(d.validTill) > new Date()
    );

    if (!discount) {
      return res.status(400).json({
        message: 'Invalid or expired discount code'
      });
    }

    res.json({
      success: true,
      percentage: discount.percentage,
      description: discount.description
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


// ==============================
// 📋 GET ALL FLIGHTS
// ==============================
// GET /api/flights
router.get('/', async (req, res) => {
  try {
    const flights = await Flight.find({})
      .sort({ departureTime: 1 });

    res.json({
      success: true,
      count: flights.length,
      data: flights
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


// ==============================
// 📄 GET SINGLE FLIGHT
// ==============================
// GET /api/flights/:id
router.get('/:id', async (req, res) => {
  try {
    const flight = await Flight.findById(req.params.id);

    if (!flight) {
      return res.status(404).json({ message: 'Flight not found' });
    }

    res.json({
      success: true,
      data: flight
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


// ==============================
// ➕ ADD FLIGHT (ADMIN)
// ==============================
// POST /api/flights
router.post('/', protect, admin, async (req, res) => {
  try {
    const flight = await Flight.create(req.body);

    res.status(201).json({
      success: true,
      data: flight
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


// ==============================
// ✏️ UPDATE FLIGHT (ADMIN)
// ==============================
// PUT /api/flights/:id
router.put('/:id', protect, admin, async (req, res) => {
  try {
    const flight = await Flight.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );

    res.json({
      success: true,
      data: flight
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


module.exports = router;
