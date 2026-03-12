/**
 * seedFaculty.js — Run once to create 8 faculty accounts (one per dept)
 * Usage:  node seedFaculty.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/academic_clustering';

const facultyList = [
  { name: 'Dr. Anand Kumar',      email: 'faculty.aiml@college.edu',  password: 'aiml@faculty123',  department: 'AIML' },
  { name: 'Dr. Priya Selvam',     email: 'faculty.aids@college.edu',  password: 'aids@faculty123',  department: 'AIDS' },
  { name: 'Dr. Rajesh Venkat',    email: 'faculty.cse@college.edu',   password: 'cse@faculty123',   department: 'CSE'  },
  { name: 'Dr. Nithya Pillai',    email: 'faculty.it@college.edu',    password: 'it@faculty123',    department: 'IT'   },
  { name: 'Dr. Suresh Natarajan', email: 'faculty.ece@college.edu',   password: 'ece@faculty123',   department: 'ECE'  },
  { name: 'Dr. Meena Iyer',       email: 'faculty.eee@college.edu',   password: 'eee@faculty123',   department: 'EEE'  },
  { name: 'Dr. Karthik Gopal',    email: 'faculty.bt@college.edu',    password: 'bt@faculty123',    department: 'BT'   },
  { name: 'Dr. Kavitha Ramesh',   email: 'faculty.mech@college.edu',  password: 'mech@faculty123',  department: 'MECH' },
];

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB:', MONGO_URI, '\n');

    let created = 0, updated = 0, skipped = 0;

    for (const f of facultyList) {
      // Check by email OR by old wrong department (ID -> IT fix)
      const exists = await User.findOne({ email: f.email });
      if (exists) {
        // Update department in case it was wrong (e.g. ID -> IT)
        if (exists.department !== f.department) {
          await User.findByIdAndUpdate(exists._id, { department: f.department });
          console.log(`🔄 Updated dept: ${f.email} → ${exists.department} ➜ ${f.department}`);
          updated++;
        } else {
          console.log(`⏭  Skipped (already exists): ${f.email} | dept: ${f.department}`);
          skipped++;
        }
        continue;
      }
      await User.create({ ...f, role: 'faculty' });
      console.log(`✅ Created: ${f.name} | ${f.department} | ${f.email}`);
      created++;
    }

    // Also fix any old 'ID' department faculty to 'IT'
    const wrongDept = await User.findOneAndUpdate(
      { role: 'faculty', department: 'ID' },
      { department: 'IT' },
      { new: true }
    );
    if (wrongDept) console.log(`🔄 Fixed old ID→IT dept for: ${wrongDept.email}`);

    console.log(`\n📊 Done — ${created} created, ${updated} updated, ${skipped} skipped`);
    console.log('\n🔐 FACULTY LOGIN CREDENTIALS:');
    console.log('─'.repeat(65));
    facultyList.forEach(f => {
      console.log(`  ${f.department.padEnd(6)} | ${f.email.padEnd(28)} | ${f.password}`);
    });
    console.log('─'.repeat(65));

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

seed();
