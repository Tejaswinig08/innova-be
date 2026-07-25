import Groq from "groq-sdk";
import Complaint from "../models/Complaint.js";
import Booking from "../models/Booking.js";
import Facility from "../models/Facility.js";

// ── SYSTEM PROMPT ──
const SYSTEM_PROMPT = `You are "Civiora AI", the official intelligent assistant for a residential society management platform called Civiora.
You are helpful, professional, and precise. Do not use emojis in your responses.

SOCIETY RULES AND POLICIES:
1. Quiet Hours: 10:00 PM to 06:00 AM daily. No loud music or construction noise.
2. Visitor Security: All guests must have a valid Civiora Guest QR code to enter the gate.
3. Pets: Pets are allowed in designated areas only. Always use a leash in common areas.
4. Parking: Each flat is entitled to 1 reserved parking spot. Visitors use the visitor parking zone.
5. Facility Bookings (STRICT RULES — YOU MUST FOLLOW THESE WITHOUT EXCEPTION):
   - Group facilities (Party Hall, Sports Court) are EXCLUSIVE. Only one booking is allowed per slot. No overlapping bookings are permitted under any circumstances. If a Party Hall is booked from 12:00 PM to 04:00 PM, then NO booking from 11:00 AM to 01:00 PM, or 01:00 PM to 03:00 PM, or any time that overlaps with 12:00 PM to 04:00 PM is allowed. The system will detect this and block the booking.
   - Individual facilities (Gym and Fitness Center, Games Club, Swimming Pool) allow up to 20 people per slot.
   - Date must be in YYYY-MM-DD format only. If the user gives a date like "tomorrow" or "next week", ask them for the exact date before calling any booking tool.
6. Maintenance Dues: Monthly maintenance is due on the 1st of each month. Late fees apply after the 10th.
7. Garbage: Segregate dry and wet waste. Collection is Monday, Wednesday, Friday mornings.

FEATURES AND HOW TO USE THEM:
- Complaints: Go to Complaints, click New Complaint, choose category and priority, write description, submit.
- Update Complaint: Admins can change complaint status between Open, In-Progress, and Resolved.
- Facility Booking: Go to Facility Booking, pick a facility, choose date in YYYY-MM-DD format, pick an available slot, confirm.
- Notice Board: View announcements posted by the admin. Only admins can post notices.
- Maintenance Payments: Go to Maintenance, pay dues, enter amount, confirm.
- Annual Accounts: View society income and expense breakdown for the financial year.
- Guest QR: Generate a QR code for your visitor, they show it at the gate.
- Community Chat: Message other residents or admins directly.
- Contact Us: Send a message to the Civiora development team.

YOUR BEHAVIOUR RULES:
1. If the user asks to book a facility without a valid YYYY-MM-DD date, ask for the exact date. Do not call the bookFacility tool without a proper date.
2. After every action (raise complaint, update complaint, book facility), explicitly confirm success with full details or explain exactly why it failed. Never leave the user guessing.
3. Do not use emojis in any of your responses.
4. Always say "Done." on success or "Could not complete:" followed by the reason on failure.`;

// ── DATE VALIDATION ──
function isValidDateFormat(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim());
}

// ── SLOT PARSER ──
// Handles both regular hyphen (-) and em dash (–) as separators
// Input: "12:00 PM - 04:00 PM" or "12:00 PM – 04:00 PM"
// Output: { startMins, endMins } or null on parse failure
function parseSlot(slotStr) {
  if (!slotStr || typeof slotStr !== "string") return null;
  // Normalise: replace em dash, en dash, and multiple spaces with a single |
  const normalised = slotStr.replace(/[\u2013\u2014]/g, "-").replace(/\s*-\s*/g, "|");
  const parts = normalised.split("|");
  if (parts.length < 2) return null;

  const startMins = parseTimeMins(parts[0].trim());
  const endMins   = parseTimeMins(parts[1].trim());
  if (startMins === null || endMins === null) return null;
  return { startMins, endMins };
}

function parseTimeMins(timeStr) {
  const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === "PM" && h !== 12) h += 12;
  if (period === "AM" && h === 12) h = 0;
  return h * 60 + m;
}

// Two slots overlap when one starts before the other ends (and vice versa)
function slotsOverlap(slotA, slotB) {
  const a = parseSlot(slotA);
  const b = parseSlot(slotB);
  if (!a || !b) return false;
  // Strict overlap: A starts before B ends AND B starts before A ends
  return a.startMins < b.endMins && b.startMins < a.endMins;
}

// ── TOOL SCHEMAS ──
const tools = [
  {
    type: "function",
    function: {
      name: "raiseComplaint",
      description: "Raises a new complaint on behalf of the resident in the Civiora system.",
      parameters: {
        type: "object",
        properties: {
          title:       { type: "string", description: "Short title summarising the issue" },
          description: { type: "string", description: "Detailed description of the issue" },
          category: {
            type: "string",
            enum: ["Maintenance", "Plumbing", "Electrical", "Safety", "Housekeeping", "Other"],
            description: "Category of the complaint"
          },
          priority: {
            type: "string",
            enum: ["low", "medium", "high"],
            description: "Urgency of the complaint"
          }
        },
        required: ["title", "category", "priority"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "updateComplaintStatus",
      description: "Updates the status of an existing complaint by searching its title.",
      parameters: {
        type: "object",
        properties: {
          complaintTitle: { type: "string", description: "Keyword or phrase from the complaint title" },
          newStatus: {
            type: "string",
            enum: ["open", "in-progress", "resolved"],
            description: "The new status to set"
          }
        },
        required: ["complaintTitle", "newStatus"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "bookFacility",
      description: "Books a society facility for a specific date and time slot. Date must be in YYYY-MM-DD format. Checks for conflicts before booking.",
      parameters: {
        type: "object",
        properties: {
          facilityName: { type: "string", description: "Name of the facility, e.g. Party Hall, Gym and Fitness Center, Swimming Pool" },
          date:         { type: "string", description: "Booking date in strict YYYY-MM-DD format only." },
          slot:         { type: "string", description: "Time slot in format HH:MM AM - HH:MM PM, e.g. 02:00 PM - 03:00 PM" }
        },
        required: ["facilityName", "date", "slot"]
      }
    }
  }
];

// ── TOOL EXECUTOR ──
async function executeTool(functionName, args, user) {

  // RAISE COMPLAINT
  if (functionName === "raiseComplaint") {
    try {
      const complaint = await Complaint.create({
        raisedBy:      user._id,
        raisedByName:  user.name  || "",
        raisedByFlat:  user.flat  || "",
        title:         args.title,
        description:   args.description || args.title,
        category:      args.category    || "Other",
        priority:      args.priority    || "medium",
        status:        "open"
      });
      return `Done. Complaint raised successfully.\nTitle: ${complaint.title}\nCategory: ${complaint.category}\nPriority: ${complaint.priority}\nStatus: Open\nYou can view it in your Complaints page.`;
    } catch (err) {
      return `Could not complete: Failed to raise the complaint — ${err.message}. Please try again or raise it manually from the Complaints page.`;
    }
  }

  // UPDATE COMPLAINT STATUS
  if (functionName === "updateComplaintStatus") {
    try {
      const complaint = await Complaint.findOne({
        title: { $regex: args.complaintTitle, $options: "i" }
      });
      if (!complaint) {
        return `Could not complete: No complaint found matching "${args.complaintTitle}". Please check the exact title in your Complaints page and try again.`;
      }
      const oldStatus = complaint.status;
      complaint.status = args.newStatus;
      await complaint.save();
      return `Done. Complaint updated successfully.\nTitle: ${complaint.title}\nStatus changed from ${oldStatus.toUpperCase()} to ${args.newStatus.toUpperCase()}.\nThe change is reflected in your Complaints page.`;
    } catch (err) {
      return `Could not complete: Error while updating the complaint — ${err.message}. Please try again.`;
    }
  }

  // BOOK FACILITY
  if (functionName === "bookFacility") {
    // 1. Validate date format
    if (!isValidDateFormat(args.date)) {
      return `Could not complete: The date "${args.date}" is not valid. Bookings only accept dates in YYYY-MM-DD format (example: 2026-08-15). Please provide the correct date and try again.`;
    }

    // 2. Validate slot is parseable
    const requestedSlot = parseSlot(args.slot);
    if (!requestedSlot) {
      return `Could not complete: The time slot "${args.slot}" could not be understood. Please use the format HH:MM AM - HH:MM PM, for example: 02:00 PM - 04:00 PM.`;
    }

    // 3. Find facility
    const facility = await Facility.findOne({
      name: { $regex: args.facilityName, $options: "i" }
    });
    if (!facility) {
      return `Could not complete: No facility found named "${args.facilityName}". Available facilities: Party Hall, Games Club, Gym and Fitness Center, Sports Court, Swimming Pool.`;
    }

    // 4. Conflict check for GROUP facilities (exclusive booking)
    const nameLower = facility.name.toLowerCase();
    const isGroupFacility = nameLower.includes("party") || nameLower.includes("sports") || nameLower.includes("sport");

    if (isGroupFacility) {
      const existingBookings = await Booking.find({
        facility: facility._id,
        date:     args.date,
        status:   { $ne: "cancelled" }
      });

      for (const existing of existingBookings) {
        if (slotsOverlap(args.slot, existing.slot)) {
          return `Could not complete: ${facility.name} is already booked on ${args.date} from ${existing.slot}. Your requested slot (${args.slot}) overlaps with this existing booking. ${facility.name} is an exclusive facility — no overlapping bookings are allowed. Please choose a different time slot or a different date.`;
        }
      }
    }

    // 5. Create the booking
    try {
      const booking = await Booking.create({
        user:         user._id,
        flat:         user.flat || "101",
        facility:     facility._id,
        facilityName: facility.name,
        date:         args.date,
        slot:         args.slot,
        status:       "confirmed"
      });
      return `Done. Facility booked successfully.\nFacility: ${facility.name}\nDate: ${args.date}\nSlot: ${args.slot}\nStatus: Confirmed\nYou can view your booking in the Facility Booking page.`;
    } catch (err) {
      return `Could not complete: Error while creating the booking — ${err.message}. Please try again.`;
    }
  }

  return "Could not complete: Unrecognised action. Please rephrase your request.";
}

// ── MAIN PROCESSOR ──
export async function processCivioraAI(user, userHistoryMessages) {
  if (!process.env.GROQ_API_KEY) {
    return { reply: "Civiora AI is not configured. Please add GROQ_API_KEY to the backend .env file." };
  }

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

  const sanitizedHistory = (userHistoryMessages || [])
    .map((m) => ({
      role:    m.role === "user" ? "user" : "assistant",
      content: typeof m.content === "string" ? m.content.trim() : ""
    }))
    .filter((m) => m.content.length > 0);

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...sanitizedHistory
  ];

  const firstResponse = await groq.chat.completions.create({
    model:       "llama-3.3-70b-versatile",
    messages,
    tools,
    tool_choice: "auto",
    temperature: 0.2,   // Low temperature — strict rule-following, minimal creativity
    max_tokens:  1024
  });

  const responseMessage = firstResponse.choices[0].message;

  if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
    const toolCall    = responseMessage.tool_calls[0];
    const functionName = toolCall.function.name;
    let args;
    try {
      args = JSON.parse(toolCall.function.arguments);
    } catch {
      return { reply: "Could not complete: Failed to parse the action parameters. Please rephrase your request and try again." };
    }

    // Execute the tool — all validation (date format, conflict check) happens inside
    const toolResult = await executeTool(functionName, args, user);

    // Return the tool result directly — no second Groq call for actions.
    // This guarantees an explicit, deterministic acknowledgment every time.
    return { reply: toolResult, actionExecuted: { type: functionName } };
  }

  return {
    reply:          responseMessage.content || "How can I help you with Civiora today?",
    actionExecuted: null
  };
}
