import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import KMeansPanel from '../../components/KMeansPanel';

ChartJS.register(ArcElement, Tooltip, Legend);

const DEPT_COLORS = {
  AIML: '#6366f1', AIDS: '#8b5cf6', CSE: '#0ea5e9',
  IT: '#14b8a6', ECE: '#f59e0b', EEE: '#ef4444',
  BT: '#10b981', MECH: '#f97316'
};

const FacultyDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentRecords, setRecentRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  const deptColor = DEPT_COLORS[user?.department] || '#1a1f71';

  const fetchStats = async () => {
    try {
      const [sRes, rRes] = await Promise.all([
        api.get('/records/stats'),
        api.get('/records?limit=5')
      ]);
      setStats(sRes.data.stats);
      setRecentRecords(rRes.data.records);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStats(); }, []); // eslint-disable-line

  if (loading) return (
    <div className="d-flex justify-content-center align-items-center" style={{ height: '60vh' }}>
      <div className="spinner-border" style={{ color: deptColor }}></div>
    </div>
  );

  const clusterData = {
    labels: ['High Performer (A)', 'Medium Performer (B)', 'Low Performer (C)'],
    datasets: [{
      data: [stats?.clusters?.A || 0, stats?.clusters?.B || 0, stats?.clusters?.C || 0],
      backgroundColor: ['#00c896', '#ffb800', '#ff4757'],
      borderWidth: 0
    }]
  };

  const totalStudents = stats?.total || 0;
  const pctA = totalStudents ? Math.round((stats?.clusters?.A / totalStudents) * 100) : 0;
  const pctC = totalStudents ? Math.round((stats?.clusters?.C / totalStudents) * 100) : 0;

  return (
    <div className="container page-container">

      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="page-header d-flex align-items-center justify-content-between flex-wrap gap-3 mb-4">
        <div className="d-flex align-items-center gap-3">
          {/* Dept badge */}
          <div style={{
            width: 54, height: 54, borderRadius: 14,
            background: deptColor, display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 800, fontSize: '1rem', flexShrink: 0
          }}>
            {user?.department}
          </div>
          <div>
            <h1 className="page-title mb-0">Faculty Dashboard</h1>
            <p className="page-subtitle mb-0">
              Welcome, <strong>{user?.name}</strong> — 
              <span style={{ color: deptColor, fontWeight: 600 }}> {user?.department} Department</span>
            </p>
          </div>
        </div>
        <Link to="/faculty/records" className="btn btn-primary">
          <i className="bi bi-plus-circle me-2"></i>Add Record
        </Link>
      </div>

      {/* ── DEPT INFO BANNER ────────────────────────────────────── */}
      <div className="mb-4 p-3 d-flex align-items-center gap-3 flex-wrap" style={{
        background: `${deptColor}12`, borderRadius: 14,
        border: `1.5px solid ${deptColor}30`
      }}>
        <i className="bi bi-info-circle" style={{ color: deptColor, fontSize: '1.2rem' }}></i>
        <div style={{ fontSize: '0.9rem', color: '#374151' }}>
          You are viewing data for <strong style={{ color: deptColor }}>{user?.department} department only</strong>.
          Your dashboard shows only students assigned to your department.
          {pctC > 30 && (
            <span className="ms-2 text-danger fw-bold">
              ⚠️ {pctC}% students are in Cluster C — consider intervention!
            </span>
          )}
        </div>
      </div>

      {/* ── STAT CARDS ──────────────────────────────────────────── */}
      <div className="row g-3 mb-4">
        {[
          { label: 'Total Students', value: totalStudents, icon: 'people-fill', color: deptColor },
          { label: 'High Performers (A)', value: stats?.clusters?.A || 0, icon: 'trophy-fill', color: '#00c896' },
          { label: 'Medium Performers (B)', value: stats?.clusters?.B || 0, icon: 'bar-chart-fill', color: '#ffb800' },
          { label: 'Needs Attention (C)', value: stats?.clusters?.C || 0, icon: 'exclamation-triangle-fill', color: '#ff4757' },
        ].map((card, i) => (
          <div className="col-6 col-md-3" key={i}>
            <div className="stat-card" style={{ borderTop: `4px solid ${card.color}` }}>
              <div className="stat-icon" style={{ background: `${card.color}18`, color: card.color }}>
                <i className={`bi bi-${card.icon}`}></i>
              </div>
              <div className="stat-number" style={{ color: card.color }}>{card.value}</div>
              <div className="stat-label">{card.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── AVERAGES ROW ────────────────────────────────────────── */}
      <div className="row g-3 mb-4">
        {[
          { label: 'Avg CGPA', value: stats?.averages?.avgCgpa?.toFixed(2) || '—', icon: 'mortarboard-fill' },
          { label: 'Avg Attendance', value: stats?.averages?.avgAttendance ? `${stats.averages.avgAttendance.toFixed(1)}%` : '—', icon: 'calendar-check-fill' },
          { label: 'Avg Internal', value: stats?.averages?.avgInternal?.toFixed(1) || '—', icon: 'file-earmark-text-fill' },
          { label: 'High Performer %', value: `${pctA}%`, icon: 'graph-up-arrow' },
        ].map((item, i) => (
          <div className="col-6 col-md-3" key={i}>
            <div className="form-card text-center py-3">
              <i className={`bi bi-${item.icon} mb-1`} style={{ fontSize: '1.4rem', color: deptColor }}></i>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1a1f71' }}>{item.value}</div>
              <div style={{ fontSize: '0.78rem', color: '#6b7280' }}>{item.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── CHART + RECENT ──────────────────────────────────────── */}
      <div className="row g-4 mb-4">
        <div className="col-md-5">
          <div className="form-card h-100">
            <h6 className="fw-bold mb-3" style={{ color: deptColor }}>
              <i className="bi bi-pie-chart-fill me-2"></i>
              {user?.department} Cluster Distribution
            </h6>
            {totalStudents === 0 ? (
              <div className="text-center py-4 text-muted">
                <i className="bi bi-database fs-2 d-block mb-2"></i>
                No records yet — upload students to see chart
              </div>
            ) : (
              <div style={{ maxWidth: 260, margin: '0 auto' }}>
                <Doughnut data={clusterData} options={{ plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } }, cutout: '65%' }} />
              </div>
            )}
          </div>
        </div>

        <div className="col-md-7">
          <div className="form-card h-100">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h6 className="fw-bold mb-0" style={{ color: deptColor }}>
                <i className="bi bi-clock-history me-2"></i>Recent Students
              </h6>
              <Link to="/faculty/records" className="btn btn-sm btn-outline-primary" style={{ borderRadius: 8 }}>
                View All
              </Link>
            </div>
            {recentRecords.length === 0 ? (
              <div className="text-center py-4 text-muted">
                <i className="bi bi-journal-x fs-2 d-block mb-2"></i>
                No records yet
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover mb-0" style={{ fontSize: '0.85rem' }}>
                  <thead>
                    <tr>
                      <th>Student</th><th>CGPA</th><th>Attend</th><th>Cluster</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentRecords.map(r => (
                      <tr key={r._id}>
                        <td>
                          <div className="fw-600">{r.studentName}</div>
                          <div className="text-muted" style={{ fontSize: '0.72rem' }}>{r.studentId}</div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 700, color: r.cgpa >= 8 ? '#00c896' : r.cgpa >= 6.5 ? '#cc8800' : '#ff4757' }}>
                            {r.cgpa}
                          </span>
                        </td>
                        <td>{r.attendance}%</td>
                        <td><span className={`cluster-badge cluster-${r.cluster}`}>{r.cluster}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── K-MEANS PANEL ───────────────────────────────────────── */}
      <KMeansPanel onComplete={fetchStats} fixedDepartment={user?.department} />
    </div>
  );
};

export default FacultyDashboard;
