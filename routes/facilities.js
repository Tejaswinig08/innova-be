import express from "express";
import Facility from "../models/Facility.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

// GET /api/facilities — get all facilities
router.get("/", protect, async (req, res) => {
  try {
    const facilities = await Facility.find().sort({ name: 1 });
    res.json(facilities);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/facilities — create a facility (admin only)
router.post("/", protect, authorize("admin"), async (req, res) => {
  try {
    const { name, capacity, hourlyRate, available } = req.body;
    const facility = await Facility.create({ name, capacity, hourlyRate, available });
    res.status(201).json(facility);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/facilities/:id — update a facility (admin only)
router.put("/:id", protect, authorize("admin"), async (req, res) => {
  try {
    const facility = await Facility.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!facility) {
      return res.status(404).json({ message: "Facility not found" });
    }
    res.json(facility);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
