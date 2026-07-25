import express from "express";
import Booking from "../models/Booking.js";
import Facility from "../models/Facility.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

function getFacilityCapacity(facility) {
  if (!facility || !facility.name) return 1;
  const nameLower = facility.name.toLowerCase();
  const isGroup =
    nameLower.includes("party") ||
    nameLower.includes("sports") ||
    nameLower.includes("sport") ||
    nameLower.includes("hall");
  return isGroup ? 1 : 20;
}

// GET /api/bookings/society — get all bookings across the society for Annual Accounts
router.get("/society", protect, async (req, res) => {
  try {
    const bookings = await Booking.find()
      .populate("facility", "name")
      .sort({ createdAt: -1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/bookings — get all bookings (admin) or user's bookings (resident)
router.get("/", protect, async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === "resident") {
      filter = { user: req.user._id };
    }
    const bookings = await Booking.find(filter)
      .populate("facility", "name")
      .sort({ createdAt: -1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

function toMinutes(timeStr) {
  if (!timeStr) return 0;
  const match = timeStr.trim().match(/^(\d+):(\d+)\s*(AM|PM)$/i);
  if (!match) {
    const parts = timeStr.trim().split(":");
    if (parts.length === 2) {
      return Number(parts[0]) * 60 + Number(parts[1]);
    }
    return 0;
  }
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3].toUpperCase();
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

function parseSlot(slotStr) {
  if (!slotStr) return null;
  const parts = slotStr.split(/–|-/);
  if (parts.length !== 2) return null;
  const startMin = toMinutes(parts[0]);
  const endMin = toMinutes(parts[1]);
  return { startMin, endMin };
}

function isRangeOverlap(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

function isGroupOverlapWithCleaning(startA, endA, startB, endB) {
  // Enforces 60-minute cleaning buffer between group bookings
  return startA < endB + 60 && startB < endA + 60;
}

// GET /api/bookings/availability — check availability for a start time
router.get("/availability", protect, async (req, res) => {
  try {
    const { facility: facilityId, date, time } = req.query;
    if (!facilityId || !date || !time) {
      return res.status(400).json({ message: "Missing query parameters" });
    }

    const facility = await Facility.findById(facilityId);
    if (!facility) {
      return res.status(404).json({ message: "Facility not found" });
    }

    const capacity = getFacilityCapacity(facility);
    const start24 = toMinutes(time);
    const end24 = start24 + 60;

    const bookings = await Booking.find({
      facility: facilityId,
      date,
      status: { $nin: ["cancelled", "Cancelled"] },
    });

    let booked = 0;
    bookings.forEach((b) => {
      const bSlot = parseSlot(b.slot);
      if (bSlot) {
        const overlap =
          capacity === 1
            ? isGroupOverlapWithCleaning(start24, end24, bSlot.startMin, bSlot.endMin)
            : isRangeOverlap(start24, end24, bSlot.startMin, bSlot.endMin);
        if (overlap) booked += 1;
      }
    });

    const available = Math.max(0, capacity - booked);
    const isFull = available <= 0;

    res.json({
      booked,
      available,
      isFull,
      capacity,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/bookings/conflict-check — check range overlap conflicts
router.get("/conflict-check", protect, async (req, res) => {
  try {
    const { facility: facilityId, date, startTime, endTime } = req.query;
    if (!facilityId || !date || !startTime || !endTime) {
      return res.status(400).json({ message: "Missing query parameters" });
    }

    const facility = await Facility.findById(facilityId);
    if (!facility) {
      return res.status(404).json({ message: "Facility not found" });
    }

    const capacity = getFacilityCapacity(facility);
    const startMin = toMinutes(startTime);
    const endMin = toMinutes(endTime);

    const bookings = await Booking.find({
      facility: facilityId,
      date,
      status: { $nin: ["cancelled", "Cancelled"] },
    });

    if (capacity === 1) {
      // Group facility: enforce 1 hour cleaning buffer after each group booking
      const conflict = bookings.some((b) => {
        const bSlot = parseSlot(b.slot);
        return bSlot && isGroupOverlapWithCleaning(startMin, endMin, bSlot.startMin, bSlot.endMin);
      });
      return res.json({ conflict, capacity });
    } else {
      // Individual facility: check if any hour in range reaches capacity
      let conflict = false;
      for (let hr = startMin; hr < endMin; hr += 60) {
        let count = 0;
        bookings.forEach((b) => {
          const bSlot = parseSlot(b.slot);
          if (bSlot && isRangeOverlap(hr, hr + 60, bSlot.startMin, bSlot.endMin)) {
            count++;
          }
        });
        if (count >= capacity) {
          conflict = true;
          break;
        }
      }
      return res.json({ conflict, capacity });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/bookings/locked-slots — get fully booked slots for a facility on a date
router.get("/locked-slots", protect, async (req, res) => {
  try {
    const { facility: facilityId, date } = req.query;
    if (!facilityId || !date) {
      return res.status(400).json({ message: "Missing query parameters" });
    }

    const facility = await Facility.findById(facilityId);
    if (!facility) {
      return res.status(404).json({ message: "Facility not found" });
    }

    const capacity = getFacilityCapacity(facility);
    const bookings = await Booking.find({
      facility: facilityId,
      date,
      status: { $nin: ["cancelled", "Cancelled"] },
    });

    res.json({
      lockedSlots: bookings.map((b) => b.slot),
      capacity,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/bookings — create a new booking
router.post("/", protect, async (req, res) => {
  try {
    const { facilityId, date, slot } = req.body;

    const facility = await Facility.findById(facilityId);
    if (!facility) {
      return res.status(404).json({ message: "Facility not found" });
    }

    const newSlot = parseSlot(slot);
    if (!newSlot) {
      return res.status(400).json({ message: "Invalid time slot format" });
    }

    const capacity = getFacilityCapacity(facility);

    const bookings = await Booking.find({
      facility: facilityId,
      date,
      status: { $nin: ["cancelled", "Cancelled"] },
    });

    if (capacity === 1) {
      const hasConflict = bookings.some((b) => {
        const bSlot = parseSlot(b.slot);
        return (
          bSlot &&
          isGroupOverlapWithCleaning(newSlot.startMin, newSlot.endMin, bSlot.startMin, bSlot.endMin)
        );
      });

      if (hasConflict) {
        return res.status(400).json({
          message: "This slot is already booked. Try some other slot.",
        });
      }
    } else {
      for (let hr = newSlot.startMin; hr < newSlot.endMin; hr += 60) {
        let count = 0;
        bookings.forEach((b) => {
          const bSlot = parseSlot(b.slot);
          if (bSlot && isRangeOverlap(hr, hr + 60, bSlot.startMin, bSlot.endMin)) {
            count++;
          }
        });
        if (count >= capacity) {
          return res.status(400).json({
            message: "This time slot has reached its maximum capacity. Try some other slot.",
          });
        }
      }
    }

    const booking = await Booking.create({
      facility: facilityId,
      facilityName: facility.name,
      user: req.user._id,
      flat: req.user.flat || "N/A",
      date,
      slot,
      status: "confirmed",
    });

    res.status(201).json(booking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/bookings/:id — update booking status
router.put("/:id", protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const updated = await Booking.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE /api/bookings/:id — cancel booking
router.delete("/:id", protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    await booking.deleteOne();
    res.json({ message: "Booking cancelled" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
