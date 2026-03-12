import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

const StudentDashboard = () => {
  const { user } = useAuth();
  const [latestRecord, setLatestRecord] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.get('/records/my-records');
        if (res.data.records.length > 0) setLatestRecord(res.data.records[0]);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return (
    <div className="d-flex justify-content-center align-items-center" style={{ height: '60vh' }}>
      <div className="spinner-border text-primary"></div>
    </div>
  );

  const clusterConfig = {
    A: { color: '#00c896', bg: 'rgba(0,200,150,0.08)', border: 'rgba(0,200,150,0.3)',  label: 'High Performer',   icon: '🏆', msg: "You're excelling academically! Keep up the outstanding work." },
    B: { color: '#cc8800', bg: 'rgba(255,184,0,0.08)', border: 'rgba(255,184,0,0.3)',   label: 'Medium Performer', icon: '📈', msg: 'Good progress! Focus on improving your CGPA and clearing backlogs to reach Cluster A.' },
    C: { color: '#ff4757', bg: 'rgba(255,71,87,0.08)', border: 'rgba(255,71,87,0.3)',   label: 'Needs Improvement',icon: '💪', msg: "Don't give up! Use the suggestions and AI chatbot to create your improvement plan." },
  };

  const cc = latestRecord ? clusterConfig[latestRecord.cluster] : null;

  const kpis = latestRecord ? [
    {
      label: 'CGPA',
      value: latestRecord.cgpa,
      suffix: '/ 10',
      icon: 'mortarboard-fill',
      progress: (latestRecord.cgpa / 10) * 100,
      color: latestRecord.cgpa >= 8 ? '#00c896' : latestRecord.cgpa >= 6.5 ? '#cc8800' : '#ff4757',
      bg:    latestRecord.cgpa >= 8 ? 'rgba(0,200,150,0.1)' : latestRecord.cgpa >= 6.5 ? 'rgba(255,184,0,0.1)' : 'rgba(255,71,87,0.1)',
    },
    {
      label: 'Attendance',
      value: `${latestRecord.attendance}%`,
      suffix: '/ 100%',
      icon: 'calendar-check-fill',
      progress: latestRecord.attendance,
      color: latestRecord.attendance >= 75 ? '#00c896' : latestRecord.attendance >= 65 ? '#cc8800' : '#ff4757',
      bg:    latestRecord.attendance >= 75 ? 'rgba(0,200,150,0.1)' : latestRecord.attendance >= 65 ? 'rgba(255,184,0,0.1)' : 'rgba(255,71,87,0.1)',
    },
    {
      label: 'Internal Marks',
      value: latestRecord.internalMarks,
      suffix: '/ 100',
      icon: 'file-earmark-check-fill',
      progress: latestRecord.internalMarks,
      color: latestRecord.internalMarks >= 70 ? '#00c896' : latestRecord.internalMarks >= 55 ? '#cc8800' : '#ff4757',
      bg:    latestRecord.internalMarks >= 70 ? 'rgba(0,200,150,0.1)' : latestRecord.internalMarks >= 55 ? 'rgba(255,184,0,0.1)' : 'rgba(255,71,87,0.1)',
    },
    {
      label: 'Backlogs',
      value: latestRecord.backlogs,
      suffix: latestRecord.backlogs === 1 ? 'subject' : 'subjects',
      icon: 'exclamation-triangle-fill',
      progress: latestRecord.backlogs === 0 ? 100 : Math.max(5, 100 - latestRecord.backlogs * 20),
      color: latestRecord.backlogs === 0 ? '#00c896' : '#ff4757',
      bg:    latestRecord.backlogs === 0 ? 'rgba(0,200,150,0.1)' : 'rgba(255,71,87,0.1)',
    },
  ] : [];

  return (
    <div className="container page-container">

      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="page-header mb-4">
        <h1 className="page-title">My Dashboard</h1>
        <p className="page-subtitle">Welcome back, <strong>{user?.name}</strong> — here's your academic overview</p>
      </div>

      {!latestRecord ? (
        <div className="form-card text-center py-5">
          <i className="bi bi-clipboard-data fs-1 text-muted d-block mb-3"></i>
          <h5>No Academic Records Yet</h5>
          <p className="text-muted mb-0">Your faculty hasn't added your academic records yet. Please check back later.</p>
        </div>
      ) : (
        <>
          {/* ── CLUSTER BANNER ──────────────────────────────────── */}
          <div className="mb-4 p-4" style={{
            background: cc.bg, borderRadius: 20,
            border: `1.5px solid ${cc.border}`,
            display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap'
          }}>
            <div style={{
              width: 68, height: 68, borderRadius: '50%',
              background: cc.color, color: '#fff', flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem'
            }}>
              {cc.icon}
            </div>
            <div className="flex-grow-1">
              <div style={{ fontSize: '0.75rem', color: cc.color, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                Performance Cluster
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: cc.color, fontFamily: 'Space Grotesk' }}>
                Cluster {latestRecord.cluster} — {cc.label}
              </div>
              <div style={{ color: '#4b5563', fontSize: '0.875rem', marginTop: 4 }}>{cc.msg}</div>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <Link to="/student/suggestions" className="btn btn-sm fw-600" style={{
                background: cc.color, color: '#fff', borderRadius: 10, border: 'none', padding: '0.4rem 1rem'
              }}>
                <i className="bi bi-lightbulb me-1"></i>Suggestions
              </Link>
              <Link to="/student/chatbot" className="btn btn-sm fw-600" style={{
                background: '#1a1f71', color: '#fff', borderRadius: 10, border: 'none', padding: '0.4rem 1rem'
              }}>
                <i className="bi bi-robot me-1"></i>Ask AI
              </Link>
            </div>
          </div>

          {/* ── KPI CARDS ───────────────────────────────────────── */}
          <div className="row g-3 mb-4">
            {kpis.map(({ label, value, suffix, icon, progress, color, bg }) => (
              <div key={label} className="col-6 col-md-3">
                <div className="form-card h-100" style={{ padding: '1.25rem' }}>
                  {/* Icon */}
                  <div style={{
                    width: 44, height: 44, borderRadius: 12,
                    background: bg, color, display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    fontSize: '1.25rem', marginBottom: '0.75rem'
                  }}>
                    <i className={`bi bi-${icon}`}></i>
                  </div>

                  {/* Value */}
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color, fontFamily: 'Space Grotesk', lineHeight: 1 }}>
                    {value}
                  </div>

                  {/* Label */}
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#6b7280', margin: '0.35rem 0 0.75rem' }}>
                    {label}
                  </div>

                  {/* Progress bar */}
                  <div style={{ height: 6, borderRadius: 10, background: '#e8ecf4', overflow: 'hidden', marginBottom: '0.4rem' }}>
                    <div style={{ height: '100%', width: `${Math.min(progress, 100)}%`, background: color, borderRadius: 10, transition: 'width 0.6s ease' }}></div>
                  </div>

                  {/* Sub label */}
                  <div style={{ fontSize: '0.7rem', color: '#9ca3af' }}>{value} {suffix}</div>
                </div>
              </div>
            ))}
          </div>

          {/* ── BOTTOM ROW ──────────────────────────────────────── */}
          <div className="row g-4">

            {/* Academic Summary */}
            <div className="col-md-6">
              <div className="form-card h-100">
                <h6 className="fw-bold mb-3" style={{ color: '#1a1f71' }}>
                  <i className="bi bi-file-earmark-text me-2"></i>Academic Summary
                </h6>
                <table className="table table-sm mb-0" style={{ fontSize: '0.875rem' }}>
                  <tbody>
                    {[
                      ['Student ID',   latestRecord.studentId],
                      ['Department',   latestRecord.department],
                      ['Current Term', latestRecord.term],
                      ['Cluster',      `${latestRecord.cluster} — ${latestRecord.clusterLabel}`],
                      ['Last Updated', new Date(latestRecord.updatedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })],
                    ].map(([k, v]) => (
                      <tr key={k}>
                        <td style={{ border: 'none', color: '#6b7280', fontWeight: 600, paddingLeft: 0, width: '45%' }}>{k}</td>
                        <td style={{ border: 'none', fontWeight: 500, paddingLeft: 0 }}>
                          {k === 'Cluster'
                            ? <span className={`cluster-badge cluster-${latestRecord.cluster}`}>{v}</span>
                            : v
                          }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quick Suggestions */}
            <div className="col-md-6">
              <div className="form-card h-100">
                <h6 className="fw-bold mb-3" style={{ color: '#1a1f71' }}>
                  <i className="bi bi-lightbulb me-2 text-warning"></i>Quick Suggestions
                </h6>
                {latestRecord.suggestions?.length > 0 ? (
                  <>
                    {latestRecord.suggestions.slice(0, 3).map((s, i) => (
                      <div key={i} className="d-flex align-items-start gap-2 mb-3">
                        <div style={{
                          width: 24, height: 24, borderRadius: '50%', background: cc.bg,
                          color: cc.color, fontWeight: 700, fontSize: '0.75rem', flexShrink: 0,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 1
                        }}>
                          {i + 1}
                        </div>
                        <div style={{ fontSize: '0.875rem', color: '#374151', lineHeight: 1.5 }}>{s}</div>
                      </div>
                    ))}
                    <Link to="/student/suggestions" className="btn btn-sm btn-outline-primary mt-1" style={{ borderRadius: 8 }}>
                      View All Suggestions →
                    </Link>
                  </>
                ) : (
                  <div className="text-muted" style={{ fontSize: '0.875rem' }}>
                    No suggestions yet. Run K-Means clustering to generate suggestions.
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default StudentDashboard;