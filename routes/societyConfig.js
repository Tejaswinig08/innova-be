import express from "express";
import SocietyConfig from "../models/SocietyConfig.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

function calculateFlatsPerWing(totalFloors, flatsPerFloor, exceptions = []) {
  let total = 0;
  const excMap = new Map();
  exceptions.forEach((ex) => {
    if (ex.floor >= 1 && ex.floor <= totalFloors) {
      excMap.set(Number(ex.floor), Number(ex.flatsCount));
    }
  });

  for (let fl = 1; fl <= totalFloors; fl++) {
    total += excMap.has(fl) ? excMap.get(fl) : Number(flatsPerFloor);
  }
  return total;
}

// GET /api/society-config - get config for user's society
router.get("/", protect, async (req, res) => {
  try {
    const defaultConfig = {
      wings: ["A"],
      totalFloors: 10,
      flatsPerFloor: 4,
      exceptions: [],
      flatsPerWing: 40,
    };
    if (!req.user.societyId) {
      return res.json(defaultConfig);
    }
    const config = await SocietyConfig.findOne({ societyId: req.user.societyId });
    res.json(config || defaultConfig);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/society-config - create/update config
router.put("/", protect, authorize("admin"), async (req, res) => {
  try {
    const { wings, totalFloors = 10, flatsPerFloor = 4, exceptions = [] } = req.body;
    if (!req.user.societyId) {
      return res.status(400).json({ message: "No society associated with this admin." });
    }

    const calculatedFlatsPerWing = calculateFlatsPerWing(
      Number(totalFloors),
      Number(flatsPerFloor),
      Array.isArray(exceptions) ? exceptions : []
    );

    const config = await SocietyConfig.findOneAndUpdate(
      { societyId: req.user.societyId },
      {
        societyId: req.user.societyId,
        wings,
        totalFloors: Number(totalFloors),
        flatsPerFloor: Number(flatsPerFloor),
        exceptions: Array.isArray(exceptions) ? exceptions : [],
        flatsPerWing: calculatedFlatsPerWing,
      },
      { upsert: true, new: true, runValidators: true }
    );
    res.json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
