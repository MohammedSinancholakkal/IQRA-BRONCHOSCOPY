const Permission = require("../Models/Permission");

// @desc Get all available permissions
exports.getPermissions = async (req, res) => {
  try {
    const permissions = await Permission.find().sort({ category: 1, name: 1 });
    res.json(permissions);
  } catch (err) {
    res.status(500).json({ message: "Error fetching permissions" });
  }
};  

// @desc Create new Permission (rarely used via API, mostly seeded)
exports.createPermission = async (req, res) => {
  try {
    const { name, category, description } = req.body;
    
    const permissionExists = await Permission.findOne({ name });
    if (permissionExists) return res.status(400).json({ message: "Permission already exists" });

    const newPermission = new Permission({ name, category, description });
    await newPermission.save();
    res.status(201).json(newPermission);
  } catch (err) {
    res.status(500).json({ message: "Error creating permission" });
  }
};
