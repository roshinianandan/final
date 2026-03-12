const AcademicRecord = require('../models/AcademicRecord');
const User = require('../models/User');
const { kMeansClustering, getClusterLabel, generateSuggestions } = require('../utils/kmeans');

// @desc    Get all records (faculty = own dept only, admin = all)
// @route   GET /api/records
// @access  Admin, Faculty
exports.getAllRecords = async (req, res) => {
  try {
    const { department, term, cluster, search, page = 1, limit = 100 } = req.query;
    const query = {};

    // Faculty: ALWAYS locked to their own department (case-insensitive exact match)
    if (req.user.role === 'faculty') {
      query.department = { $regex: `^${req.user.department}$`, $options: 'i' };
    } else if (department) {
      // Admin: optional filter
      query.department = { $regex: `^${department}$`, $options: 'i' };
    }

    if (term)    query.term = term;
    if (cluster) query.cluster = cluster;
    if (search)  query.$or = [
      { studentId:   { $regex: search, $options: 'i' } },
      { studentName: { $regex: search, $options: 'i' } }
    ];

    const total   = await AcademicRecord.countDocuments(query);
    const records = await AcademicRecord.find(query)
      .populate('addedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    res.json({ success: true, count: records.length, total, pages: Math.ceil(total / limit), currentPage: Number(page), records });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single record
exports.getRecord = async (req, res) => {
  try {
    const record = await AcademicRecord.findById(req.params.id).populate('addedBy', 'name email');
    if (!record) return res.status(404).json({ success: false, message: 'Record not found' });
    res.json({ success: true, record });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get student's own records
exports.getMyRecords = async (req, res) => {
  try {
    const records = await AcademicRecord.find({
      $or: [{ studentUserId: req.user._id }, { studentId: req.user.studentId }]
    }).sort({ createdAt: -1 });
    res.json({ success: true, count: records.length, records });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create record
exports.createRecord = async (req, res) => {
  try {
    const { studentId, studentName, department, term, attendance, cgpa, internalMarks, backlogs } = req.body;
    let studentUserId = null;
    const studentUser = await User.findOne({ studentId, role: 'student' });
    if (studentUser) studentUserId = studentUser._id;
    const record = await AcademicRecord.create({
      studentId, studentName, studentUserId, department, term,
      attendance, cgpa, internalMarks, backlogs, addedBy: req.user._id
    });
    res.status(201).json({ success: true, message: 'Record created successfully', record });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update record
exports.updateRecord = async (req, res) => {
  try {
    const { studentId, studentName, department, term, attendance, cgpa, internalMarks, backlogs } = req.body;
    let record = await AcademicRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ success: false, message: 'Record not found' });
    const { ruleBasedCluster } = require('../utils/kmeans');
    const newData = { cgpa, attendance, internalMarks, backlogs };
    const cluster = ruleBasedCluster(newData);
    const clusterLabel = getClusterLabel(cluster);
    const suggestions = generateSuggestions({ ...newData, cluster });
    record = await AcademicRecord.findByIdAndUpdate(
      req.params.id,
      { studentId, studentName, department, term, attendance, cgpa, internalMarks, backlogs, cluster, clusterLabel, suggestions, clusterMethod: 'rule-based' },
      { new: true, runValidators: true }
    );
    res.json({ success: true, message: 'Record updated successfully', record });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete record
exports.deleteRecord = async (req, res) => {
  try {
    const record = await AcademicRecord.findByIdAndDelete(req.params.id);
    if (!record) return res.status(404).json({ success: false, message: 'Record not found' });
    res.json({ success: true, message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get stats (faculty = own dept, admin = all)
exports.getStats = async (req, res) => {
  try {
    const baseQuery = req.user.role === 'faculty'
      ? { department: { $regex: `^${req.user.department}$`, $options: 'i' } }
      : {};

    const total    = await AcademicRecord.countDocuments(baseQuery);
    const clusterA = await AcademicRecord.countDocuments({ ...baseQuery, cluster: 'A' });
    const clusterB = await AcademicRecord.countDocuments({ ...baseQuery, cluster: 'B' });
    const clusterC = await AcademicRecord.countDocuments({ ...baseQuery, cluster: 'C' });

    const matchStage = req.user.role === 'faculty'
      ? [{ $match: { department: { $regex: `^${req.user.department}$`, $options: 'i' } } }]
      : [];

    const avgStats = await AcademicRecord.aggregate([
      ...matchStage,
      { $group: { _id: null, avgCgpa: { $avg: '$cgpa' }, avgAttendance: { $avg: '$attendance' }, avgInternal: { $avg: '$internalMarks' }, avgBacklogs: { $avg: '$backlogs' } } }
    ]);

    const departmentStats = await AcademicRecord.aggregate([
      ...matchStage,
      { $group: { _id: '$department', count: { $sum: 1 }, avgCgpa: { $avg: '$cgpa' } } },
      { $sort: { count: -1 } }
    ]);

    res.json({
      success: true,
      stats: {
        total,
        clusters: { A: clusterA, B: clusterB, C: clusterC },
        averages: avgStats[0] || {},
        byDepartment: departmentStats,
        department: req.user.role === 'faculty' ? req.user.department : null
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Run K-Means (faculty = own dept only)
exports.runKMeans = async (req, res) => {
  try {
    const { department, term } = req.body;
    const query = {};

    if (req.user.role === 'faculty') {
      query.department = { $regex: `^${req.user.department}$`, $options: 'i' };
    } else if (department) {
      query.department = { $regex: `^${department}$`, $options: 'i' };
    }
    if (term) query.term = term;

    const records = await AcademicRecord.find(query);
    if (records.length < 3) {
      return res.status(400).json({ success: false, message: `Need at least 3 records. Currently have ${records.length}.` });
    }

    const clustered = kMeansClustering(records.map(r => r.toObject()), 3);
    const bulkOps = clustered.map(student => ({
      updateOne: {
        filter: { _id: student._id },
        update: {
          $set: {
            cluster: student.kmeansCluster,
            clusterLabel: getClusterLabel(student.kmeansCluster),
            clusterMethod: 'kmeans',
            kmeansMetadata: student.kmeansMetadata || {},
            suggestions: generateSuggestions({ ...student, cluster: student.kmeansCluster })
          }
        }
      }
    }));

    await AcademicRecord.bulkWrite(bulkOps);
    const clusterCounts = { A: 0, B: 0, C: 0 };
    clustered.forEach(s => { clusterCounts[s.kmeansCluster]++; });

    res.json({
      success: true,
      message: `K-Means completed on ${records.length} records`,
      results: {
        totalRecords: records.length,
        iterations: clustered[0]?.kmeansMetadata?.iterations || 0,
        clusters: {
          A: { count: clusterCounts.A, label: 'High Performer' },
          B: { count: clusterCounts.B, label: 'Medium Performer' },
          C: { count: clusterCounts.C, label: 'Low Performer' }
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    K-Means analysis
exports.getKMeansAnalysis = async (req, res) => {
  try {
    const matchStage = req.user.role === 'faculty'
      ? [{ $match: { department: { $regex: `^${req.user.department}$`, $options: 'i' } } }]
      : [];

    const baseQuery = req.user.role === 'faculty'
      ? { department: { $regex: `^${req.user.department}$`, $options: 'i' } }
      : {};

    const records = await AcademicRecord.find(baseQuery);
    if (records.length === 0) return res.json({ success: true, analysis: null, message: 'No records found' });

    const byMethod = await AcademicRecord.aggregate([
      ...matchStage,
      { $group: { _id: '$clusterMethod', count: { $sum: 1 } } }
    ]);

    const clusterStats = await AcademicRecord.aggregate([
      ...matchStage,
      { $group: { _id: '$cluster', count: { $sum: 1 }, avgCgpa: { $avg: '$cgpa' }, avgAttendance: { $avg: '$attendance' }, avgInternal: { $avg: '$internalMarks' }, avgBacklogs: { $avg: '$backlogs' } } },
      { $sort: { _id: 1 } }
    ]);

    res.json({
      success: true,
      analysis: {
        totalRecords: records.length,
        clusteringMethod: byMethod,
        clusterStats,
        lastUpdated: records.sort((a, b) => b.updatedAt - a.updatedAt)[0]?.updatedAt
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};