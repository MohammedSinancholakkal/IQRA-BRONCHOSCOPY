const mongoose = require("mongoose");

const permissionSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    unique: true,
    lowercase: true,
    trim: true 
  },
  category: { 
    type: String, 
    required: true,
    enum: ["Patient", "User", "Role", "Report", "Settings", "General"]
  },
  description: { 
    type: String 
  }
}, { timestamps: true });

module.exports = mongoose.model("Permission", permissionSchema);
