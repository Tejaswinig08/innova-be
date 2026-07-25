import express from "express";
import Expense from "../models/Expense.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

// GET /api/expenses — fetch all expenses
router.get("/", protect, async (req, res) => {
  try {
    const expenses = await Expense.find().sort({ createdAt: -1 });
    res.json(expenses);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/expenses — create new expense (admin only)
router.post("/", protect, authorize("admin"), async (req, res) => {
  try {
    const { name, amount, category } = req.body;
    const expense = await Expense.create({ name, amount, category });
    res.status(201).json(expense);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE /api/expenses/:id — delete expense (admin only)
router.delete("/:id", protect, authorize("admin"), async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }
    await expense.deleteOne();
    res.json({ message: "Expense deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
