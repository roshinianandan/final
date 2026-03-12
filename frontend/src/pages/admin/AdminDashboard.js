import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Doughnut, Bar } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title } from 'chart.js';
import api from '../../utils/api';
import KMeansPanel from '../../components/KMeansPanel';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

const DEPT_COLORS = [
  'rgba(99,102,241,0.85)',   // AIML
  'rgba(139,92,246,0.85)',   // AIDS
  'rgba(14,165,233,0.85)',   // CSE
  'rgba(20,184,166,0.85)',   // IT
  'rgba(245,158,11,0.85)',   // ECE
  'rgba(239,68,68,0.85)',    // EEE
  'rgba(16,185,129,0.85)',   // BT
  'rgba(249,115,22,0.85)',   // MECH
];

const AdminDashboard = () => {
  const [userStats,   setUserStats]   = useState(null);
  const [recordStats, setRecordStats] = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [syncing,     setSyncing]     = useState(false);
  const [syncMsg,     setSyncMsg]     = useState('');

  const fetchStats = async () => {
    try {
      const [uRes, rRes] = await Promise.all([
        api.get('/users/stats'),
        api.get('/records/stats')
      ]);
      setUserStats(uRes.data.stats);
      setRecordStats(rRes.data.stats);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStats(); }, []);

  const handleSync = async () => {
    setSyncing(true);
    setSyncMsg('');
    try {
      const res = await api.post('/users/sync-students');
      setSyncMsg(`✅ Sync complete — ${res.data.created} accounts created, ${res.data.skipped} already existed.`);
      fetchStats();
    } catch (err) {
      setSyncMsg('❌ Sync failed: ' + (err.response?.data?.message || err.message));
    } finally {
      setSyncing(false);
    }
  };

  if (loading) return (
    <div className="d-flex justify-content-center align-items-center" style={{ height: '60vh' }}>
      <div className="spinner-border text-primary"></div>
    </div>
  );

  // ── KEY COUNTS ───────────────────────────────────────────────
  // studentsInRecords = unique student IDs across all academic records (true count)
  // students          = user accounts with role=student (may be fewer if some CSVs skipped)
  const totalRecords        = recordStats?.total          || 0;
  const studentsInRecords   = userStats?.studentsInRecords || 0;  // unique students in DB records
  const studentsWithLogins  = userStats?.students          || 0;  // actual login accounts
  const missingAccounts     = userStats?.missingAccounts   || 0;
  const hasMismatch         = missingAccounts > 0;

  const clusterData = {
    labels: ['High Performer (A)', 'Medium Performer (B)', 'Low Performer (C)'],
    datasets: [{
      data: [recordStats?.clusters?.A || 0, recordStats?.clusters?.B || 0, recordStats?.clusters?.C || 0],
      backgroundColor: ['#00c896', '#ffb800', '#ff4757'],
      borderWidth: 0,
      hoverOffset: 8
    }]
  };

  const deptLabels = recordStats?.byDepartment?.map(d => d._id) || [];
  const deptData = {
    labels: deptLabels,
    datasets: [{
      label: 'Students',
      data: recordStats?.byDepartment?.map(d => d.count) || [],
      backgroundColor: deptLabels.map((_, i) => DEPT_COLORS[i % DEPT_COLORS.length]),
      borderRadius: 8,
    }]
  };

  // Stat cards — Students shows studentsInRecords (true count), not just login accounts
  const statCards = [
    { label: 'Total Users',   value: userStats?.total   || 0, icon: 'people-fill',     color: '#1a1f71', bg: 'rgba(26,31,113,0.1)'  },
    { label: 'Students',      value: studentsInRecords,        icon: 'mortarboard-fill', color: '#00c896', bg: 'rgba(0,200,150,0.1)'  },
    { label: 'Faculty',       value: userStats?.faculty || 0, icon: 'person-workspace', color: '#00c2ff', bg: 'rgba(0,194,255,0.1)'  },
    { label: 'Total Records', value: totalRecords,             icon: 'journal-text',     color: '#ff6b35', bg: 'rgba(255,107,53,0.1)' },
  ];

  return (
    <div className="container page-container">

      {/* HEADER */}
      <div className="page-header d-flex align-items-center justify-content-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Admin Dashboard</h1>
          <p className="page-subtitle">System overview and performance analytics</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <button className="btn btn-outline-success btn-sm" onClick={fetchStats}>
            <i className="bi bi-arrow-clockwise me-1"></i>Refresh
          </button>
          <Link to="/admin/users" className="btn btn-primary">
            <i className="bi bi-person-plus me-2"></i>Add User
          </Link>
        </div>
      </div>

      {/* ── MISMATCH WARNING ──────────────────────────────────── */}
      {hasMismatch && (
        <div className="mb-4 p-3 d-flex align-items-center justify-content-between flex-wrap gap-3"
          style={{ background: '#fff8e1', borderRadius: 12, border: '1.5px solid #ffb800' }}>
          <div>
            <div className="fw-bold" style={{ color: '#b45309' }}>
              <i className="bi bi-exclamation-triangle-fill me-2"></i>
              Missing Login Accounts ({missingAccounts} students)
            </div>
            <div style={{ fontSize: '0.85rem', color: '#78350f' }}>
              <strong>{studentsInRecords} students</strong> have academic records, but only
              <strong> {studentsWithLogins} have login accounts</strong>.
              {' '}<strong>{missingAccounts}</strong> students cannot log in yet.
              Click <strong>Sync Accounts</strong> to create their logins automatically.
            </div>
            {syncMsg && (
              <div className="mt-1 fw-bold" style={{ fontSize: '0.85rem', color: syncMsg.startsWith('✅') ? '#065f46' : '#991b1b' }}>
                {syncMsg}
              </div>
            )}
          </div>
          <button className="btn btn-warning fw-bold" onClick={handleSync} disabled={syncing}
            style={{ borderRadius: 10, whiteSpace: 'nowrap' }}>
            {syncing
              ? <><span className="spinner-border spinner-border-sm me-2"></span>Syncing...</>
              : <><i className="bi bi-arrow-repeat me-2"></i>Sync Accounts ({missingAccounts})</>
            }
          </button>
        </div>
      )}

      {/* ── ALL GOOD BANNER ───────────────────────────────────── */}
      {!hasMismatch && totalRecords > 0 && (
        <div className="mb-4 p-3 d-flex align-items-center gap-3"
          style={{ background: 'rgba(0,200,150,0.08)', borderRadius: 12, border: '1px solid rgba(0,200,150,0.3)' }}>
          <i className="bi bi-check-circle-fill text-success fs-5"></i>
          <div style={{ fontSize: '0.88rem', color: '#065f46' }}>
            All <strong>{studentsInRecords} students</strong> have academic records and matching login accounts. ✅
          </div>
        </div>
      )}

      {/* ── STAT CARDS ───────────────────────────────────────── */}
      <div className="row g-4 mb-4">
        {statCards.map(({ label, value, icon, color, bg }) => (
          <div key={label} className="col-6 col-md-3">
            <div className="stat-card">
              <div className="stat-icon" style={{ background: bg, color }}>
                <i className={`bi bi-${icon}`}></i>
              </div>
              <div className="stat-value" style={{ color }}>{value}</div>
              <div className="stat-label">{label}</div>
              {/* Sub-labels for clarity */}
              {label === 'Students' && (
                <div style={{ fontSize: '0.7rem', marginTop: 4, color: hasMismatch ? '#b45309' : '#6b7280' }}>
                  {hasMismatch
                    ? `⚠️ ${studentsWithLogins} have logins · ${missingAccounts} missing`
                    : `✅ All have login access`
                  }
                </div>
              )}
              {label === 'Total Records' && (
                <div style={{ fontSize: '0.7rem', marginTop: 4, color: '#6b7280' }}>
                  across {deptLabels.length} departments
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ── AVERAGES ─────────────────────────────────────────── */}
      <div className="row g-4 mb-4">
        {[
          { label: 'Avg CGPA',       value: (recordStats?.averages?.avgCgpa       || 0).toFixed(2),        icon: 'graph-up',           color: '#1a1f71' },
          { label: 'Avg Attendance', value: `${(recordStats?.averages?.avgAttendance || 0).toFixed(1)}%`,  icon: 'calendar-check',     color: '#00c896' },
          { label: 'Avg Internal',   value: (recordStats?.averages?.avgInternal    || 0).toFixed(1),        icon: 'pencil-square',      color: '#00c2ff' },
          { label: 'Avg Backlogs',   value: (recordStats?.averages?.avgBacklogs    || 0).toFixed(1),        icon: 'exclamation-circle', color: '#ff6b35' },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className="col-6 col-md-3">
            <div className="stat-card text-center">
              <i className={`bi bi-${icon} fs-3 mb-2`} style={{ color }}></i>
              <div className="stat-value" style={{ color, fontSize: '1.6rem' }}>{value}</div>
              <div className="stat-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── CHARTS ───────────────────────────────────────────── */}
      <div className="row g-4 mb-4">
        <div className="col-md-5">
          <div className="form-card">
            <h6 className="mb-3" style={{ fontFamily: 'Space Grotesk', fontWeight: 600 }}>
              <i className="bi bi-pie-chart me-2 text-primary"></i>Cluster Distribution
            </h6>
            {totalRecords === 0 ? (
              <div className="text-center text-muted py-5">
                <i className="bi bi-pie-chart fs-1 d-block mb-2"></i>No records yet
              </div>
            ) : (
              <>
                <div style={{ maxWidth: 280, margin: '0 auto' }}>
                  <Doughnut data={clusterData} options={{ cutout: '65%', plugins: { legend: { position: 'bottom' } } }} />
                </div>
                <div className="d-flex justify-content-around mt-3">
                  {[
                    { label: 'A - High', val: recordStats?.clusters?.A || 0, color: '#00c896' },
                    { label: 'B - Mid',  val: recordStats?.clusters?.B || 0, color: '#ffb800' },
                    { label: 'C - Low',  val: recordStats?.clusters?.C || 0, color: '#ff4757' },
                  ].map(({ label, val, color }) => (
                    <div key={label} className="text-center">
                      <div style={{ fontSize: '1.25rem', fontWeight: 700, color }}>{val}</div>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>{label}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="col-md-7">
          <div className="form-card h-100">
            <h6 className="mb-3" style={{ fontFamily: 'Space Grotesk', fontWeight: 600 }}>
              <i className="bi bi-bar-chart me-2 text-primary"></i>Students by Department
            </h6>
            {deptData.labels.length > 0 ? (
              <Bar data={deptData} options={{
                responsive: true,
                plugins: { legend: { display: false } },
                scales: {
                  y: { beginAtZero: true, grid: { color: '#f0f0f0' }, ticks: { stepSize: 1 } },
                  x: { grid: { display: false } }
                }
              }} />
            ) : (
              <div className="text-center text-muted py-5">
                <i className="bi bi-bar-chart fs-1 d-block mb-2"></i>No department data yet
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── DEPARTMENT TABLE ─────────────────────────────────── */}
      {deptData.labels.length > 0 && (
        <div className="form-card mb-4">
          <h6 className="mb-3" style={{ fontFamily: 'Space Grotesk', fontWeight: 600 }}>
            <i className="bi bi-table me-2 text-primary"></i>Department Breakdown
          </h6>
          <div className="table-responsive">
            <table className="table table-sm table-hover mb-0" style={{ fontSize: '0.875rem' }}>
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Students</th>
                  <th>Avg CGPA</th>
                  <th>Progress</th>
                </tr>
              </thead>
              <tbody>
                {recordStats?.byDepartment?.map((dept, i) => (
                  <tr key={dept._id}>
                    <td>
                      <span className="fw-bold" style={{ color: DEPT_COLORS[i % DEPT_COLORS.length].replace('0.85', '1') }}>
                        {dept._id}
                      </span>
                    </td>
                    <td>{dept.count}</td>
                    <td>
                      <span style={{ fontWeight: 700, color: dept.avgCgpa >= 8 ? '#00c896' : dept.avgCgpa >= 6.5 ? '#cc8800' : '#ff4757' }}>
                        {dept.avgCgpa?.toFixed(2)}
                      </span>
                    </td>
                    <td style={{ width: '30%' }}>
                      <div style={{ background: '#f0f4ff', borderRadius: 6, height: 8 }}>
                        <div style={{
                          width: `${Math.min((dept.count / Math.max(...(recordStats?.byDepartment?.map(d => d.count) || [1]))) * 100, 100)}%`,
                          background: DEPT_COLORS[i % DEPT_COLORS.length],
                          borderRadius: 6, height: 8, transition: 'width 0.5s'
                        }}></div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── QUICK ACTIONS ────────────────────────────────────── */}
      <div className="form-card mb-4">
        <h6 className="mb-3" style={{ fontFamily: 'Space Grotesk', fontWeight: 600 }}>Quick Actions</h6>
        <div className="d-flex gap-3 flex-wrap">
          <Link to="/admin/users" className="btn btn-outline-primary">
            <i className="bi bi-people me-2"></i>Manage Users
          </Link>
          <Link to="/faculty/records" className="btn btn-outline-primary">
            <i className="bi bi-journal-text me-2"></i>View All Records
          </Link>
          {hasMismatch && (
            <button className="btn btn-warning fw-bold" onClick={handleSync} disabled={syncing}>
              <i className="bi bi-arrow-repeat me-2"></i>
              {syncing ? 'Syncing...' : `Fix ${missingAccounts} Missing Accounts`}
            </button>
          )}
        </div>
      </div>

      {/* ── K-MEANS PANEL ────────────────────────────────────── */}
      <div className="mt-2">
        <KMeansPanel />
      </div>
    </div>
  );
};

export default AdminDashboard;
