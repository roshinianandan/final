import React, { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'react-toastify';
import api from '../../utils/api';

const initialForm = {
  studentId: '', studentName: '', department: '', term: '',
  attendance: '', cgpa: '', internalMarks: '', backlogs: 0
};

const departments = ['AIML', 'AIDS', 'CSE', 'IT', 'ECE', 'EEE', 'BT', 'MECH'];
const terms = ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8'];

const ManageRecords = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [editRecord, setEditRecord] = useState(null);
  const [formData, setFormData] = useState(initialForm);
  const [filters, setFilters] = useState({ search: '', cluster: '', department: '' });

  const [csvData, setCsvData] = useState([]);
  const [csvErrors, setCsvErrors] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef();

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.search) params.search = filters.search;
      if (filters.cluster) params.cluster = filters.cluster;
      if (filters.department) params.department = filters.department;
      const res = await api.get('/records', { params });
      setRecords(res.data.records);
    } catch (err) {
      toast.error('Failed to load records');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  const openCreate = () => { setEditRecord(null); setFormData(initialForm); setShowModal(true); };

  const openEdit = (rec) => {
    setEditRecord(rec);
    setFormData({
      studentId: rec.studentId, studentName: rec.studentName,
      department: rec.department, term: rec.term,
      attendance: rec.attendance, cgpa: rec.cgpa,
      internalMarks: rec.internalMarks, backlogs: rec.backlogs
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editRecord) {
        await api.put(`/records/${editRecord._id}`, formData);
        toast.success('Record updated successfully');
      } else {
        await api.post('/records', formData);
        toast.success('Record added successfully');
      }
      setShowModal(false);
      fetchRecords();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  const deleteRecord = async (id, name) => {
    if (!window.confirm(`Delete record for "${name}"?`)) return;
    try {
      await api.delete(`/records/${id}`);
      toast.success('Record deleted');
      fetchRecords();
    } catch (err) {
      toast.error('Delete failed');
    }
  };

  // ── CSV PARSING ────────────────────────────────────────────
  const parseCSV = (text) => {
    const lines = text.trim().split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return { data: [], errors: ['File is empty or has no data rows.'] };

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\s+/g, ''));
    const required = ['studentid','studentname','department','term','attendance','cgpa','internalmarks','backlogs'];
    const missing = required.filter(r => !headers.includes(r));
    if (missing.length > 0) return { data: [], errors: [`Missing required columns: ${missing.join(', ')}`] };

    const hasEmail = headers.includes('email');
    const hasPassword = headers.includes('password');

    const data = [], errors = [];

    lines.slice(1).forEach((line, idx) => {
      const row = line.split(',').map(v => v.trim());
      const rowNum = idx + 2;
      const obj = {};
      headers.forEach((h, i) => { obj[h] = row[i] || ''; });

      const firstName = obj['studentname']?.split(' ')[0]?.toLowerCase() || '';

      const record = {
        studentId:    obj['studentid'],
        studentName:  obj['studentname'],
        department:   obj['department'],
        term:         obj['term'],
        attendance:   parseFloat(obj['attendance']),
        cgpa:         parseFloat(obj['cgpa']),
        internalMarks:parseFloat(obj['internalmarks']),
        backlogs:     parseInt(obj['backlogs']) || 0,
        email:        hasEmail && obj['email'] ? obj['email'] : `${firstName}@gmail.com`,
        password:     hasPassword && obj['password'] ? obj['password'] : `${firstName}@123`,
      };

      const rowErrors = [];
      if (!record.studentId)    rowErrors.push('Missing Student ID');
      if (!record.studentName)  rowErrors.push('Missing Student Name');
      if (!record.department)   rowErrors.push('Missing Department');
      if (!record.term)         rowErrors.push('Missing Term');
      if (isNaN(record.attendance) || record.attendance < 0 || record.attendance > 100) rowErrors.push('Invalid Attendance');
      if (isNaN(record.cgpa) || record.cgpa < 0 || record.cgpa > 10)                   rowErrors.push('Invalid CGPA');
      if (isNaN(record.internalMarks) || record.internalMarks < 0 || record.internalMarks > 100) rowErrors.push('Invalid Internal Marks');
      if (isNaN(record.backlogs) || record.backlogs < 0)                                rowErrors.push('Invalid Backlogs');

      if (rowErrors.length > 0) {
        errors.push(`Row ${rowNum} (${record.studentId || 'unknown'}): ${rowErrors.join(', ')}`);
      } else {
        data.push(record);
      }
    });

    return { data, errors };
  };

  const handleFileSelect = (file) => {
    if (!file) return;
    if (!file.name.endsWith('.csv')) { toast.error('Please upload a CSV file only'); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      const { data, errors } = parseCSV(e.target.result);
      setCsvData(data);
      setCsvErrors(errors);
      setUploadResult(null);
    };
    reader.readAsText(file);
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFileSelect(e.dataTransfer.files[0]);
  };

  const handleBulkUpload = async () => {
    if (csvData.length === 0) { toast.error('No valid records to upload'); return; }
    setUploading(true);
    let usersCreated = 0, usersFailed = 0, recordsCreated = 0, recordsFailed = 0;

    for (const row of csvData) {
      // Step 1: Create student user account
      try {
        await api.post('/users', {
          name: row.studentName,
          email: row.email,
          password: row.password,
          role: 'student',
          studentId: row.studentId,
          department: row.department,
        });
        usersCreated++;
      } catch (err) {
        // User may already exist — still try to add record
        if (err.response?.status === 400) {
          usersCreated++; // already exists, count as ok
        } else {
          usersFailed++;
        }
      }

      // Step 2: Create academic record
      try {
        await api.post('/records', {
          studentId:    row.studentId,
          studentName:  row.studentName,
          department:   row.department,
          term:         row.term,
          attendance:   row.attendance,
          cgpa:         row.cgpa,
          internalMarks:row.internalMarks,
          backlogs:     row.backlogs,
        });
        recordsCreated++;
      } catch {
        recordsFailed++;
      }
    }

    setUploadResult({ usersCreated, usersFailed, recordsCreated, recordsFailed });
    setUploading(false);
    if (recordsCreated > 0) {
      toast.success(`✅ ${recordsCreated} records + ${usersCreated} accounts created!`);
      fetchRecords();
    }
    if (recordsFailed > 0) toast.error(`${recordsFailed} records failed`);
  };

  const downloadTemplate = () => {
    const header = 'studentId,studentName,department,term,attendance,cgpa,internalMarks,backlogs,email,password';
    const sample = [
      'AI2024001,Ravi Kumar,AIML,Semester 1,85,8.5,75,0,ravi@gmail.com,ravi@123',
      'AD2024001,Priya Devi,AIDS,Semester 2,72,7.2,68,1,priya@gmail.com,priya@123',
      'IT2024001,Arjun Raj,IT,Semester 3,60,5.8,55,2,arjun@gmail.com,arjun@123',
    ].join('\n');
    const blob = new Blob([header + '\n' + sample], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'student_records_template.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const resetUpload = () => {
    setCsvData([]); setCsvErrors([]); setUploadResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="container page-container">
      <div className="page-header d-flex align-items-center justify-content-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Academic Records</h1>
          <p className="page-subtitle">Manage student performance records</p>
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-primary" onClick={() => { resetUpload(); setShowUploadModal(true); }}>
            <i className="bi bi-cloud-upload me-2"></i>Bulk Upload
          </button>
          <button className="btn btn-primary" onClick={openCreate}>
            <i className="bi bi-plus-circle me-2"></i>Add Record
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="form-card mb-4">
        <div className="row g-3">
          <div className="col-md-4">
            <div className="input-group">
              <span className="input-group-text bg-white border-end-0"><i className="bi bi-search text-muted"></i></span>
              <input className="form-control border-start-0" placeholder="Search student name or ID..."
                value={filters.search} onChange={e => setFilters({...filters, search: e.target.value})} />
            </div>
          </div>
          <div className="col-md-3">
            <select className="form-select" value={filters.cluster} onChange={e => setFilters({...filters, cluster: e.target.value})}>
              <option value="">All Clusters</option>
              <option value="A">A – High Performer</option>
              <option value="B">B – Medium Performer</option>
              <option value="C">C – Low Performer</option>
            </select>
          </div>
          <div className="col-md-3">
            <select className="form-select" value={filters.department} onChange={e => setFilters({...filters, department: e.target.value})}>
              <option value="">All Departments</option>
              {departments.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div className="col-md-2 d-flex align-items-center">
            <small className="text-muted">{records.length} records</small>
          </div>
        </div>
      </div>

      {/* Records Table */}
      <div className="data-table">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr>
                <th>Student</th><th>Department</th><th>Term</th>
                <th>CGPA</th><th>Attendance</th><th>Internal</th>
                <th>Backlogs</th><th>Cluster</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="text-center py-4"><div className="spinner-border text-primary"></div></td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-5 text-muted">
                  <i className="bi bi-journal-x fs-2 d-block mb-2"></i>No records found
                </td></tr>
              ) : records.map(r => (
                <tr key={r._id}>
                  <td>
                    <div className="fw-600" style={{ fontSize: '0.9rem' }}>{r.studentName}</div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>{r.studentId}</div>
                  </td>
                  <td style={{ fontSize: '0.875rem' }}>{r.department}</td>
                  <td style={{ fontSize: '0.875rem' }}>{r.term}</td>
                  <td><span className="fw-700" style={{ color: r.cgpa >= 8 ? '#00c896' : r.cgpa >= 6.5 ? '#cc8800' : '#ff4757' }}>{r.cgpa}</span></td>
                  <td style={{ fontSize: '0.875rem' }}>{r.attendance}%</td>
                  <td style={{ fontSize: '0.875rem' }}>{r.internalMarks}</td>
                  <td><span className={`badge ${r.backlogs > 0 ? 'bg-danger' : 'bg-success'}`}>{r.backlogs}</span></td>
                  <td><span className={`cluster-badge cluster-${r.cluster}`}>{r.cluster} – {r.clusterLabel}</span></td>
                  <td>
                    <div className="d-flex gap-1">
                      <button className="btn btn-sm btn-outline-primary" onClick={() => openEdit(r)}><i className="bi bi-pencil"></i></button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => deleteRecord(r._id, r.studentName)}><i className="bi bi-trash"></i></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT MODAL */}
      {showModal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className={`bi bi-${editRecord ? 'pencil' : 'plus-circle'} me-2`}></i>
                  {editRecord ? 'Edit Academic Record' : 'Add Academic Record'}
                </h5>
                <button className="btn-close" onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Student ID *</label>
                      <input className="form-control" value={formData.studentId} onChange={e => setFormData({...formData, studentId: e.target.value})} placeholder="e.g. AI2024001" required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Student Name *</label>
                      <input className="form-control" value={formData.studentName} onChange={e => setFormData({...formData, studentName: e.target.value})} placeholder="Full name" required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Department *</label>
                      <select className="form-select" value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})} required>
                        <option value="">Select Department</option>
                        {departments.map(d => <option key={d}>{d}</option>)}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Term *</label>
                      <select className="form-select" value={formData.term} onChange={e => setFormData({...formData, term: e.target.value})} required>
                        <option value="">Select Term</option>
                        {terms.map(t => <option key={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="col-md-3">
                      <label className="form-label">CGPA (0-10) *</label>
                      <input type="number" min="0" max="10" step="0.01" className="form-control" value={formData.cgpa} onChange={e => setFormData({...formData, cgpa: e.target.value})} required />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label">Attendance % *</label>
                      <input type="number" min="0" max="100" className="form-control" value={formData.attendance} onChange={e => setFormData({...formData, attendance: e.target.value})} required />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label">Internal Marks *</label>
                      <input type="number" min="0" max="100" className="form-control" value={formData.internalMarks} onChange={e => setFormData({...formData, internalMarks: e.target.value})} required />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label">Backlogs *</label>
                      <input type="number" min="0" className="form-control" value={formData.backlogs} onChange={e => setFormData({...formData, backlogs: parseInt(e.target.value) || 0})} required />
                    </div>
                  </div>
                  <div className="alert alert-info mt-3 mb-0" style={{ fontSize: '0.8rem', borderRadius: 10 }}>
                    <i className="bi bi-info-circle me-2"></i>
                    <strong>Cluster logic:</strong> A (CGPA≥8, Att≥75%, Int≥70, Backlogs=0) | B (CGPA≥6.5, Att≥65%, Backlogs≤1) | C (else)
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">
                    <i className={`bi bi-${editRecord ? 'check2' : 'plus'} me-2`}></i>
                    {editRecord ? 'Update Record' : 'Add Record'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* BULK UPLOAD MODAL */}
      {showUploadModal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-xl">
            <div className="modal-content">
              <div className="modal-header" style={{ background: 'linear-gradient(135deg, #1a1f71, #2d35a8)' }}>
                <h5 className="modal-title text-white">
                  <i className="bi bi-cloud-upload me-2"></i>Bulk Upload Student Records
                </h5>
                <button className="btn-close btn-close-white" onClick={() => setShowUploadModal(false)}></button>
              </div>

              <div className="modal-body p-4">

                {/* Info banner */}
                <div className="mb-4 p-3" style={{ background: 'rgba(0,200,150,0.08)', borderRadius: 12, border: '1px solid rgba(0,200,150,0.3)' }}>
                  <div className="fw-bold mb-1" style={{ color: '#00a878' }}>
                    <i className="bi bi-person-check me-2"></i>Auto Login Account Creation
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#374151' }}>
                    When you upload the CSV, student login accounts are <strong>automatically created</strong>.
                    Each student can login using their <strong>email</strong> and <strong>password</strong> from the CSV.
                    <br/>If email/password columns are missing, defaults will be used:
                    <code className="ms-2">firstname@gmail.com</code> / <code>firstname@123</code>
                  </div>
                </div>

                {/* Step 1 */}
                <div className="mb-4 p-3" style={{ background: '#f0f4ff', borderRadius: 12, border: '1px solid #d0d8ff' }}>
                  <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
                    <div>
                      <div className="fw-bold" style={{ color: '#1a1f71' }}>
                        <i className="bi bi-download me-2"></i>Step 1 — Download CSV Template
                      </div>
                      <small className="text-muted">
                        Columns: studentId, studentName, department, term, attendance, cgpa, internalMarks, backlogs, <strong>email</strong>, <strong>password</strong>
                      </small>
                    </div>
                    <button className="btn btn-outline-primary btn-sm" onClick={downloadTemplate} style={{ borderRadius: 10 }}>
                      <i className="bi bi-file-earmark-arrow-down me-2"></i>Download Template
                    </button>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="mb-4">
                  <div className="fw-bold mb-2" style={{ color: '#1a1f71' }}>
                    <i className="bi bi-upload me-2"></i>Step 2 — Upload Your CSV File
                  </div>
                  <div
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleFileDrop}
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      border: `2px dashed ${dragOver ? '#1a1f71' : '#c0ccee'}`,
                      borderRadius: 14, padding: '2rem', textAlign: 'center',
                      cursor: 'pointer', background: dragOver ? '#eef2ff' : '#f8faff', transition: 'all 0.2s'
                    }}
                  >
                    <i className="bi bi-cloud-arrow-up" style={{ fontSize: '2.5rem', color: dragOver ? '#1a1f71' : '#a0aec0' }}></i>
                    <div className="mt-2 fw-600" style={{ color: '#1a1f71' }}>
                      {dragOver ? 'Drop your file here!' : 'Drag & Drop CSV file here'}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.85rem' }}>or click to browse files</div>
                    <input ref={fileInputRef} type="file" accept=".csv" style={{ display: 'none' }}
                      onChange={(e) => handleFileSelect(e.target.files[0])} />
                  </div>
                </div>

                {/* Errors */}
                {csvErrors.length > 0 && (
                  <div className="mb-3 p-3" style={{ background: '#fff5f5', borderRadius: 10, border: '1px solid #ffc0c0' }}>
                    <div className="fw-bold text-danger mb-2">
                      <i className="bi bi-exclamation-triangle me-2"></i>{csvErrors.length} Validation Error(s)
                    </div>
                    {csvErrors.map((err, i) => <div key={i} style={{ fontSize: '0.82rem', color: '#c0392b' }}>• {err}</div>)}
                  </div>
                )}

                {/* Preview */}
                {csvData.length > 0 && (
                  <div className="mb-3">
                    <div className="d-flex align-items-center justify-content-between mb-2">
                      <div className="fw-bold" style={{ color: '#1a1f71' }}>
                        <i className="bi bi-table me-2"></i>
                        Preview — {csvData.length} students ready to upload
                        {csvErrors.length > 0 && <span className="text-danger ms-2">({csvErrors.length} rows skipped)</span>}
                      </div>
                      <button className="btn btn-sm btn-outline-secondary" onClick={resetUpload} style={{ borderRadius: 8 }}>
                        <i className="bi bi-x-circle me-1"></i>Clear
                      </button>
                    </div>
                    <div style={{ maxHeight: 300, overflowY: 'auto', borderRadius: 10, border: '1px solid #e8ecf4' }}>
                      <table className="table table-sm table-hover mb-0" style={{ fontSize: '0.8rem' }}>
                        <thead style={{ position: 'sticky', top: 0, background: '#1a1f71' }}>
                          <tr>
                            {['#','Student ID','Name','Dept','Term','CGPA','Att%','Internal','Backlogs','Email','Password'].map(h => (
                              <th key={h} style={{ color: '#fff', padding: '0.5rem 0.6rem', border: 'none', fontWeight: 600, whiteSpace: 'nowrap' }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {csvData.map((row, i) => (
                            <tr key={i}>
                              <td style={{ color: '#6b7280' }}>{i+1}</td>
                              <td>{row.studentId}</td>
                              <td>{row.studentName}</td>
                              <td>{row.department}</td>
                              <td>{row.term}</td>
                              <td><span style={{ fontWeight: 700, color: row.cgpa >= 8 ? '#00c896' : row.cgpa >= 6.5 ? '#cc8800' : '#ff4757' }}>{row.cgpa}</span></td>
                              <td>{row.attendance}%</td>
                              <td>{row.internalMarks}</td>
                              <td><span className={`badge ${row.backlogs > 0 ? 'bg-danger' : 'bg-success'}`}>{row.backlogs}</span></td>
                              <td style={{ color: '#1a1f71' }}>{row.email}</td>
                              <td>
                                <code style={{ background: '#f0f4ff', padding: '1px 5px', borderRadius: 4, fontSize: '0.75rem' }}>
                                  {row.password}
                                </code>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Upload Result */}
                {uploadResult && (
                  <div className="p-3 mb-3" style={{ background: 'rgba(0,200,150,0.08)', borderRadius: 10, border: '1px solid rgba(0,200,150,0.3)' }}>
                    <div className="fw-bold text-success mb-2"><i className="bi bi-check-circle me-2"></i>Upload Complete!</div>
                    <div className="row g-2" style={{ fontSize: '0.875rem' }}>
                      <div className="col-6">
                        <i className="bi bi-person-check text-success me-1"></i>
                        <strong>{uploadResult.usersCreated}</strong> student accounts created
                      </div>
                      <div className="col-6">
                        <i className="bi bi-journal-check text-success me-1"></i>
                        <strong>{uploadResult.recordsCreated}</strong> academic records added
                      </div>
                      {uploadResult.usersFailed > 0 && (
                        <div className="col-6 text-danger">
                          <i className="bi bi-person-x me-1"></i>{uploadResult.usersFailed} accounts failed
                        </div>
                      )}
                      {uploadResult.recordsFailed > 0 && (
                        <div className="col-6 text-danger">
                          <i className="bi bi-journal-x me-1"></i>{uploadResult.recordsFailed} records failed
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button className="btn btn-outline-secondary" onClick={() => setShowUploadModal(false)}>Close</button>
                <button className="btn btn-primary" onClick={handleBulkUpload} disabled={csvData.length === 0 || uploading}>
                  {uploading
                    ? <><span className="spinner-border spinner-border-sm me-2"></span>Creating accounts & uploading records...</>
                    : <><i className="bi bi-cloud-upload me-2"></i>Upload {csvData.length > 0 ? `${csvData.length} Students` : 'Students'}</>
                  }
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageRecords;