/**
 * syncStudentAccounts.js
 * Creates missing student login accounts for all existing academic records.
 * Safe to run multiple times — skips students who already have accounts.
 * 
 * Usage: node syncStudentAccounts.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const AcademicRecord = require('./models/AcademicRecord');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/academic_clustering';

async function sync() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB\n');

    // Get all unique students from records
    const records = await AcademicRecord.find({}, 'studentId studentName department').lean();

    // Deduplicate by studentId
    const uniqueStudents = {};
    for (const r of records) {
      if (r.studentId && !uniqueStudents[r.studentId]) {
        uniqueStudents[r.studentId] = r;
      }
    }

    const studentList = Object.values(uniqueStudents);
    console.log(`📋 Found ${studentList.length} unique students in records\n`);

    let created = 0, skipped = 0, failed = 0;

    for (const student of studentList) {
      // Check if user already exists by studentId
      const exists = await User.findOne({
        $or: [
          { studentId: student.studentId },
          { email: `${student.studentName.split(' ')[0].toLowerCase()}@gmail.com` }
        ]
      });

      if (exists) {
        // Make sure studentId and department are set correctly
        if (!exists.studentId || !exists.department) {
          await User.findByIdAndUpdate(exists._id, {
            studentId: student.studentId,
            department: student.department
          });
          console.log(`🔄 Updated: ${student.studentId} | ${student.studentName}`);
        }
        skipped++;
        continue;
      }

      // Create the student account
      const firstName = student.studentName.split(' ')[0].toLowerCase();
      const email = `${firstName}@gmail.com`;
      const password = `${firstName}@123`;

      try {
        await User.create({
          name: student.studentName,
          email,
          password,
          role: 'student',
          studentId: student.studentId,
          department: student.department,
        });
        console.log(`✅ Created: ${student.studentId} | ${student.studentName} | ${email} | ${password}`);
        created++;
      } catch (err) {
        // Email conflict — try with studentId suffix
        try {
          const altEmail = `${firstName}.${student.studentId.toLowerCase()}@gmail.com`;
          await User.create({
            name: student.studentName,
            email: altEmail,
            password,
            role: 'student',
            studentId: student.studentId,
            department: student.department,
          });
          console.log(`✅ Created (alt email): ${student.studentId} | ${student.studentName} | ${altEmail}`);
          created++;
        } catch (err2) {
          console.log(`❌ Failed: ${student.studentId} | ${student.studentName} — ${err2.message}`);
          failed++;
        }
      }
    }

    // Final count
    const totalStudents = await User.countDocuments({ role: 'student' });
    const totalRecords  = await AcademicRecord.countDocuments();

    console.log('\n' + '─'.repeat(60));
    console.log(`📊 Sync Complete:`);
    console.log(`   ✅ ${created} new accounts created`);
    console.log(`   ⏭  ${skipped} already existed`);
    console.log(`   ❌ ${failed} failed`);
    console.log(`\n   👨‍🎓 Total student users in DB : ${totalStudents}`);
    console.log(`   📝 Total academic records in DB: ${totalRecords}`);
    console.log('─'.repeat(60));

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('❌ Fatal error:', err.message);
    process.exit(1);
  }
}

sync();
