import express from "express";
import Payment from "../models/Payment.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

// GET /api/payments/society — get all payments for society Annual Accounts
router.get("/society", protect, async (req, res) => {
  try {
    const payments = await Payment.find().populate("user", "name").sort({ createdAt: -1 });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/payments — get all payments (admin) or user's payments (resident)
router.get("/", protect, async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === "resident") {
      filter = { flat: req.user.flat };
    }
    const payments = await Payment.find(filter).populate("user", "name").sort({ createdAt: -1 });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/payments — create a payment record
router.post("/", protect, async (req, res) => {
  try {
    const { flat, month, amount, status, paidOn, user, description } = req.body;
    let paymentData = { flat, month, amount, status, paidOn, user, description };

    if (req.user.role === "resident" || (req.user.role === "admin" && status === "paid")) {
      paymentData.user = req.user._id;
      paymentData.flat = flat || req.user.flat || "ADMIN";
      paymentData.status = status || "paid";
      if (paymentData.status === "paid") {
        paymentData.paidOn = paidOn || new Date().toISOString();
      }
    }

    const payment = await Payment.create(paymentData);
    res.status(201).json(payment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/payments/:id — update payment status
router.put("/:id", protect, async (req, res) => {
  try {
    const payment = await Payment.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!payment) {
      return res.status(404).json({ message: "Payment not found" });
    }
    res.json(payment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
