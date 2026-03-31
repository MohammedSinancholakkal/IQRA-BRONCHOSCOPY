const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true,
    trim: true 
  },
  email: { 
    type: String, 
    required: true, 
    unique: true,
    lowercase: true,
    trim: true 
  },
  password: { 
    type: String, 
    required: true 
  },
  role: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Role",
    required: true 
  },
  // User-level permission overrides
  customPermissions: [{ 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Permission" 
  }],
  status: {
    type: String,
    enum: ["active", "inactive"],
    default: "active"
  },
  // Soft Delete Fields
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true });

// Filter out deleted users by default on find queries
userSchema.pre(/^find/, function(next) {
  this.find({ isDeleted: { $ne: true } });
  next();
});

module.exports = mongoose.model("User", userSchema);