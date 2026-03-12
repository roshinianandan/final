const User = require('../models/User');
const AcademicRecord = require('../models/AcademicRecord');

// @desc    Get all users
exports.getAllUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 20 } = req.query;
    const query = {};
    if (role) query.role = role;
    if (search) query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { studentId: { $regex: search, $options: 'i' } }
    ];
    const total = await User.countDocuments(query);
    const users = await User.find(query).sort({ createdAt: -1 }).limit(limit * 1).skip((page - 1) * limit);
    res.json({ success: true, count: users.length, total, pages: Math.ceil(total / limit), currentPage: Number(page), users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single user
exports.getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create user
exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role, studentId, department } = req.body;
    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ success: false, message: 'Email already in use' });
    const user = await User.create({ name, email, password: password || 'password123', role, studentId, department });
    res.status(201).json({ success: true, message: 'User created successfully', user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update user
exports.updateUser = async (req, res) => {
  try {
    const { name, email, role, studentId, department, isActive } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { name, email, role, studentId, department, isActive },
      { new: true, runValidators: true }
    );
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, message: 'User updated successfully', user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete user
exports.deleteUser = async (req, res) => {
  try {
    if (req.params.id === req.user.id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get user stats — includes unique students from records
exports.getUserStats = async (req, res) => {
  try {
    const total    = await User.countDocuments();
    const admins   = await User.countDocuments({ role: 'admin' });
    const faculty  = await User.countDocuments({ role: 'faculty' });
    const students = await User.countDocuments({ role: 'student' });
    const active   = await User.countDocuments({ isActive: true });

    // Count unique students from academic records (the true student count)
    const uniqueStudentsInRecords = await AcademicRecord.distinct('studentId');
    const totalStudentsInRecords  = uniqueStudentsInRecords.length;

    // Count how many of those have login accounts
    const studentsWithAccounts = await User.countDocuments({
      role: 'student',
      studentId: { $in: uniqueStudentsInRecords }
    });

    const missingAccounts = totalStudentsInRecords - studentsWithAccounts;

    res.json({
      success: true,
      stats: {
        total,
        admins,
        faculty,
        students,                   // user accounts with role=student
        studentsInRecords: totalStudentsInRecords,  // unique students across all records
        studentsWithAccounts,       // how many have logins
        missingAccounts,            // how many still need accounts
        active
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Sync missing student accounts from academic records
// @route   POST /api/users/sync-students
exports.syncStudentAccounts = async (req, res) => {
  try {
    // Get all unique students from records
    const records = await AcademicRecord.find({}, 'studentId studentName department').lean();

    // Deduplicate by studentId
    const uniqueStudents = {};
    for (const r of records) {
      if (r.studentId && !uniqueStudents[r.studentId]) {
        uniqueStudents[r.studentId] = r;
      }
    }

    let created = 0, skipped = 0, failed = 0;

    for (const student of Object.values(uniqueStudents)) {
      const exists = await User.findOne({ studentId: student.studentId });
      if (exists) { skipped++; continue; }

      const firstName = student.studentName.split(' ')[0].toLowerCase();
      let email = `${firstName}@gmail.com`;

      // Handle email conflict
      const emailExists = await User.findOne({ email });
      if (emailExists) {
        email = `${firstName}.${student.studentId.toLowerCase()}@gmail.com`;
      }

      try {
        await User.create({
          name: student.studentName,
          email,
          password: `${firstName}@123`,
          role: 'student',
          studentId: student.studentId,
          department: student.department,
        });
        created++;
      } catch { failed++; }
    }

    res.json({
      success: true,
      created, skipped, failed,
      message: `Sync complete: ${created} created, ${skipped} already existed, ${failed} failed`
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};