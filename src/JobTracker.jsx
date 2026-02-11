import React, { useState, useEffect } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Trash2, Plus, Download, Edit2, X } from 'lucide-react';

const JobTracker = () => {
  const [applications, setApplications] = useState([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    company: '',
    location: '',
    position: '',
    appliedVia: 'linkedin',
    status: 'no-response'
  });

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('jobApplications');
    if (saved) {
      try {
        setApplications(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load data:', e);
      }
    }
  }, []);

  // Save to localStorage whenever applications change
  useEffect(() => {
    localStorage.setItem('jobApplications', JSON.stringify(applications));
  }, [applications]);

  // Form handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.company || !formData.position) {
      alert('Please fill in company and position');
      return;
    }

    if (editingId) {
      setApplications(prev =>
        prev.map(app =>
          app.id === editingId ? { ...app, ...formData } : app
        )
      );
      setEditingId(null);
    } else {
      setApplications(prev => [
        ...prev,
        {
          ...formData,
          id: Date.now()
        }
      ]);
    }

    setFormData({
      date: new Date().toISOString().split('T')[0],
      company: '',
      location: '',
      position: '',
      appliedVia: 'linkedin',
      status: 'no-response'
    });
    setShowForm(false);
  };

  const handleEdit = (app) => {
    setFormData({
      date: app.date,
      company: app.company,
      location: app.location,
      position: app.position,
      appliedVia: app.appliedVia,
      status: app.status
    });
    setEditingId(app.id);
    setShowForm(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this entry?')) {
      setApplications(prev => prev.filter(app => app.id !== id));
    }
  };

  const handleDeleteAll = () => {
    if (window.confirm('Are you sure you want to DELETE ALL entries? This cannot be undone.')) {
      setApplications([]);
    }
  };

  // CSV Import with proper parsing for quoted fields
  const handleCSVImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const csv = event.target.result;
        const lines = csv.split('\n');
        
        // Proper CSV parser that handles quoted fields
        const parseCSVLine = (line) => {
          const result = [];
          let current = '';
          let insideQuotes = false;

          for (let i = 0; i < line.length; i++) {
            const char = line[i];
            const nextChar = line[i + 1];

            if (char === '"') {
              if (insideQuotes && nextChar === '"') {
                current += '"';
                i++;
              } else {
                insideQuotes = !insideQuotes;
              }
            } else if (char === ',' && !insideQuotes) {
              result.push(current.trim());
              current = '';
            } else {
              current += char;
            }
          }
          result.push(current.trim());
          return result;
        };

        const headerLine = parseCSVLine(lines[0]);
        const headers = headerLine.map(h => h.toLowerCase());

        const statusMap = {
          'keine antwort': 'no-response',
          'no response': 'no-response',
          'no-response': 'no-response',
          'abgelaufen': 'no-response',
          'abgelehnt': 'rejected',
          'ablehnung': 'rejected',
          'rejected': 'rejected',
          'rückmeldung': 'interest',
          'interesse': 'interest',
          'interest': 'interest',
          'received interest': 'interest',
          'vorstellungsgespräch': 'interview',
          'bewerbungsgespräch': 'interview',
          'interview': 'interview',
          'interview invitation': 'interview',
          'einladung': 'interview',
          'angeboten': 'accepted',
          'akzeptiert': 'accepted',
          'accepted': 'accepted'
        };

        const platformMap = {
          'e-mail': 'email',
          'email': 'email',
          'linkedin': 'linkedin',
          'indeed': 'indeed',
          'stepstone': 'stepstone',
          'company-website': 'company-website',
          'company website': 'company-website',
          'website': 'company-website'
        };

        // Convert DD.MM.YY to YYYY-MM-DD
        const convertDate = (dateStr) => {
          if (!dateStr || dateStr.trim() === '') return new Date().toISOString().split('T')[0];
          
          const parts = dateStr.trim().split('.');
          if (parts.length !== 3) return new Date().toISOString().split('T')[0];
          
          let day = parts[0];
          let month = parts[1];
          let year = parts[2];
          
          // Handle 2-digit year
          if (year.length === 2) {
            year = year < 30 ? '20' + year : '19' + year;
          }
          
          return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        };

        const newApps = [];
        const statusCounts = {};
        const unmappedStatuses = [];

        for (let i = 1; i < lines.length; i++) {
          if (!lines[i].trim()) continue;

          const values = parseCSVLine(lines[i]);
          const row = {};
          headers.forEach((header, idx) => {
            row[header] = (values[idx] || '').trim();
          });

          const company = row['firma'] || row['company'] || '';
          const position = row['stelle'] || row['position'] || '';
          
          if (!company || !position) continue;

          const dateStr = row['datum'] || row['date'] || '';
          const appliedViaStr = (row['art'] || row['applied via'] || 'email').toLowerCase();
          const statusStr = (row['ergebnis'] || row['status'] || 'keine antwort').toLowerCase();

          const mappedStatus = statusMap[statusStr] || 'no-response';
          
          // Track for debugging
          if (!statusCounts[statusStr]) statusCounts[statusStr] = 0;
          statusCounts[statusStr]++;
          
          if (!statusMap[statusStr]) {
            unmappedStatuses.push(statusStr);
          }

          newApps.push({
            id: Date.now() + i,
            date: convertDate(dateStr),
            company: company,
            location: row['standort'] || row['location'] || '',
            position: position,
            appliedVia: platformMap[appliedViaStr] || 'email',
            status: mappedStatus
          });
        }

        console.log('Status values found:', statusCounts);
        console.log('Unmapped statuses:', unmappedStatuses);

        setApplications(prev => [...prev, ...newApps]);
        alert(`Successfully imported ${newApps.length} applications!\n\nCheck console (F12) to see status breakdown.`);
      } catch (error) {
        console.error(error);
        alert('Error parsing CSV: ' + error.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Statistics
  const stats = {
    total: applications.length,
    rejected: applications.filter(a => a.status === 'rejected').length,
    accepted: applications.filter(a => a.status === 'accepted').length,
    interview: applications.filter(a => a.status === 'interview').length,
    interest: applications.filter(a => a.status === 'interest').length,
    noResponse: applications.filter(a => a.status === 'no-response').length,
  };

  const rejectionRate = stats.total > 0 ? ((stats.rejected / stats.total) * 100).toFixed(1) : 0;
  const successRate = stats.total > 0 ? (((stats.accepted + stats.interview + stats.interest) / stats.total) * 100).toFixed(1) : 0;

  // Platform breakdown
  const platformData = Object.entries(
    applications.reduce((acc, app) => {
      const platform = app.appliedVia.charAt(0).toUpperCase() + app.appliedVia.slice(1);
      acc[platform] = (acc[platform] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  // Status breakdown
  const statusData = [
    { name: 'No Response', value: stats.noResponse, color: '#64748b' },
    { name: 'Interest', value: stats.interest, color: '#3b82f6' },
    { name: 'Interview', value: stats.interview, color: '#8b5cf6' },
    { name: 'Rejected', value: stats.rejected, color: '#ef4444' },
    { name: 'Accepted', value: stats.accepted, color: '#10b981' },
  ].filter(s => s.value > 0);

  // Timeline data
  const timelineData = applications.reduce((acc, app) => {
    const date = app.date;
    const existing = acc.find(d => d.date === date);
    if (existing) {
      existing.applications += 1;
    } else {
      acc.push({ date, applications: 1 });
    }
    return acc;
  }, []).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(-30);

  const styles = {
    container: {
      backgroundColor: '#0f172a',
      color: '#e2e8f0',
      minHeight: '100vh',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      width: '100%',
      margin: '0',
      padding: '0'
    },
    header: {
      background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
      borderBottom: '1px solid #1e293b',
      padding: '2rem',
      textAlign: 'center',
      width: '100%',
      boxSizing: 'border-box'
    },
    headerTitle: {
      fontSize: '2.5rem',
      fontWeight: '700',
      background: 'linear-gradient(135deg, #60a5fa, #a78bfa)',
      backgroundClip: 'text',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      marginBottom: '0.5rem'
    },
    headerSubtitle: {
      color: '#94a3b8',
      fontSize: '0.95rem'
    },
    tabs: {
      display: 'flex',
      gap: '1rem',
      padding: '1.5rem 2rem',
      borderBottom: '1px solid #1e293b',
      backgroundColor: '#0f172a',
      flexWrap: 'wrap',
      width: '100%',
      boxSizing: 'border-box'
    },
    tab: {
      padding: '0.75rem 1.5rem',
      background: 'none',
      border: 'none',
      color: '#94a3b8',
      cursor: 'pointer',
      fontSize: '1rem',
      fontWeight: '500',
      borderBottom: '2px solid transparent',
      transition: 'all 0.3s ease'
    },
    tabActive: {
      color: '#60a5fa',
      borderBottomColor: '#60a5fa'
    },
    content: {
      padding: '2rem',
      width: '100%',
      margin: '0 auto',
      boxSizing: 'border-box'
    },
    statsGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: '1.5rem',
      marginBottom: '2rem'
    },
    statCard: {
      background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
      border: '1px solid #1e293b',
      borderRadius: '12px',
      padding: '1.5rem',
      transition: 'all 0.3s ease',
      cursor: 'pointer'
    },
    statValue: {
      fontSize: '2.5rem',
      fontWeight: '700',
      margin: '0.5rem 0'
    },
    statLabel: {
      color: '#94a3b8',
      fontSize: '0.9rem',
      textTransform: 'uppercase',
      letterSpacing: '0.05em'
    },
    chartsGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, 1fr)',
      gap: '2rem',
      marginBottom: '2rem'
    },
    chartCard: {
      background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
      border: '1px solid #1e293b',
      borderRadius: '12px',
      padding: '1.5rem'
    },
    chartTitle: {
      fontSize: '1.2rem',
      marginBottom: '1rem',
      color: '#e2e8f0'
    },
    formContainer: {
      background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
      border: '1px solid #1e293b',
      borderRadius: '12px',
      padding: '2rem',
      marginBottom: '2rem'
    },
    formGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
      gap: '1.5rem',
      marginBottom: '1.5rem'
    },
    formGroup: {
      display: 'flex',
      flexDirection: 'column'
    },
    formLabel: {
      marginBottom: '0.5rem',
      color: '#cbd5e1',
      fontWeight: '500',
      fontSize: '0.9rem'
    },
    formInput: {
      padding: '0.75rem',
      backgroundColor: '#0f172a',
      border: '1px solid #1e293b',
      borderRadius: '6px',
      color: '#e2e8f0',
      fontSize: '1rem',
      fontFamily: 'inherit'
    },
    buttonGroup: {
      display: 'flex',
      gap: '1rem',
      flexWrap: 'wrap'
    },
    buttonPrimary: {
      padding: '0.75rem 1.5rem',
      background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
      color: 'white',
      border: 'none',
      borderRadius: '6px',
      cursor: 'pointer',
      fontWeight: '600',
      fontSize: '1rem',
      transition: 'all 0.3s ease',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.5rem'
    },
    table: {
      width: '100%',
      borderCollapse: 'collapse',
      marginTop: '1rem'
    },
    tableHeader: {
      backgroundColor: '#1e293b',
      borderBottom: '2px solid #1e293b'
    },
    tableHeaderCell: {
      padding: '1rem',
      textAlign: 'left',
      color: '#cbd5e1',
      fontWeight: '600'
    },
    tableCell: {
      padding: '1rem',
      borderBottom: '1px solid #1e293b'
    },
    statusBadge: {
      display: 'inline-block',
      padding: '0.35rem 0.75rem',
      borderRadius: '20px',
      fontSize: '0.85rem',
      fontWeight: '600',
      textTransform: 'capitalize'
    },
    emptyState: {
      textAlign: 'center',
      padding: '3rem',
      color: '#94a3b8'
    }
  };

  const getStatusBadgeStyle = (status) => {
    const baseStyle = { ...styles.statusBadge };
    switch (status) {
      case 'no-response':
        return { ...baseStyle, backgroundColor: '#1e293b', color: '#cbd5e1' };
      case 'interest':
        return { ...baseStyle, backgroundColor: '#dbeafe', color: '#1e40af' };
      case 'interview':
        return { ...baseStyle, backgroundColor: '#e9d5ff', color: '#6b21a8' };
      case 'rejected':
        return { ...baseStyle, backgroundColor: '#fee2e2', color: '#991b1b' };
      case 'accepted':
        return { ...baseStyle, backgroundColor: '#dcfce7', color: '#15803d' };
      default:
        return baseStyle;
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'no-response': return 'No Response';
      case 'interest': return 'Interest';
      case 'interview': return 'Interview';
      case 'rejected': return 'Rejected';
      case 'accepted': return 'Accepted';
      default: return status;
    }
  };

  return (
    <div style={styles.container}>
      <style>{`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        html, body, #root {
          width: 100%;
          margin: 0;
          padding: 0;
          background-color: #0f172a;
        }
      `}</style>
      <div style={styles.header}>
        <h1 style={styles.headerTitle}>🎯 Job Tracker</h1>
        <p style={styles.headerSubtitle}>Track applications, measure progress, land your next role</p>
      </div>

      <div style={styles.tabs}>
        <button
          style={{ ...styles.tab, ...(activeTab === 'dashboard' ? styles.tabActive : {}) }}
          onClick={() => setActiveTab('dashboard')}
        >
          Dashboard
        </button>
        <button
          style={{ ...styles.tab, ...(activeTab === 'add' ? styles.tabActive : {}) }}
          onClick={() => setActiveTab('add')}
        >
          Add Application
        </button>
        <button
          style={{ ...styles.tab, ...(activeTab === 'manage' ? styles.tabActive : {}) }}
          onClick={() => setActiveTab('manage')}
        >
          Manage ({applications.length})
        </button>
        <button
          style={{ ...styles.tab, ...(activeTab === 'import' ? styles.tabActive : {}) }}
          onClick={() => setActiveTab('import')}
        >
          Import/Export
        </button>
      </div>

      <div style={styles.content}>
        {/* DASHBOARD TAB */}
        {activeTab === 'dashboard' && (
          <>
            {applications.length === 0 ? (
              <div style={styles.emptyState}>
                <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#cbd5e1' }}>No applications tracked yet</h3>
                <p>Start by adding your first application or importing from CSV</p>
              </div>
            ) : (
              <>
                <div style={styles.statsGrid}>
                  <div style={styles.statCard}>
                    <div style={styles.statLabel}>Total Applications</div>
                    <div style={{ ...styles.statValue, color: '#60a5fa' }}>{stats.total}</div>
                  </div>
                  <div style={styles.statCard}>
                    <div style={styles.statLabel}>Positive Responses</div>
                    <div style={{ ...styles.statValue, color: '#10b981' }}>{stats.interest + stats.interview + stats.accepted}</div>
                    <div style={{ color: '#10b981', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                      {successRate}% success rate
                    </div>
                  </div>
                  <div style={styles.statCard}>
                    <div style={styles.statLabel}>Interview Invites</div>
                    <div style={{ ...styles.statValue, color: '#a78bfa' }}>{stats.interview}</div>
                  </div>
                  <div style={styles.statCard}>
                    <div style={styles.statLabel}>Accepted Offers</div>
                    <div style={{ ...styles.statValue, color: '#10b981' }}>{stats.accepted}</div>
                  </div>
                  <div style={styles.statCard}>
                    <div style={styles.statLabel}>Rejections</div>
                    <div style={{ ...styles.statValue, color: '#ef4444' }}>{stats.rejected}</div>
                    <div style={{ color: '#ef4444', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                      {rejectionRate}% rejection rate
                    </div>
                  </div>
                  <div style={styles.statCard}>
                    <div style={styles.statLabel}>No Response</div>
                    <div style={{ ...styles.statValue, color: '#64748b' }}>{stats.noResponse}</div>
                  </div>
                </div>

                <div style={styles.chartsGrid}>
                  {statusData.length > 0 && (
                    <div style={styles.chartCard}>
                      <h3 style={styles.chartTitle}>Applications by Status</h3>
                      <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                          <Pie
                            data={statusData}
                            cx="50%"
                            cy="50%"
                            labelLine={false}
                            label={({ name, value }) => `${name}: ${value}`}
                            outerRadius={80}
                            fill="#8884d8"
                            dataKey="value"
                          >
                            {statusData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {platformData.length > 0 && (
                    <div style={styles.chartCard}>
                      <h3 style={styles.chartTitle}>Applications by Platform</h3>
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={platformData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="name" stroke="#94a3b8" />
                          <YAxis stroke="#94a3b8" />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#1e293b',
                              border: '1px solid #3b82f6',
                              borderRadius: '8px'
                            }}
                          />
                          <Bar dataKey="value" fill="#60a5fa" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {timelineData.length > 0 && (
                    <div style={{ ...styles.chartCard, gridColumn: 'span 2' }}>
                      <h3 style={styles.chartTitle}>Applications Over Time (Last 30 Days)</h3>
                      <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={timelineData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="date" stroke="#94a3b8" />
                          <YAxis stroke="#94a3b8" />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#1e293b',
                              border: '1px solid #60a5fa',
                              borderRadius: '8px'
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="applications"
                            stroke="#60a5fa"
                            strokeWidth={2}
                            dot={{ fill: '#a78bfa', r: 4 }}
                            activeDot={{ r: 6 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}

        {/* ADD APPLICATION TAB */}
        {activeTab === 'add' && (
          <div style={styles.formContainer}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.5rem' }}>
              {editingId ? 'Edit Application' : 'Add New Application'}
            </h2>
            <form onSubmit={handleSubmit}>
              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Date Applied</label>
                  <input
                    style={styles.formInput}
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleInputChange}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Company Name *</label>
                  <input
                    style={styles.formInput}
                    type="text"
                    name="company"
                    value={formData.company}
                    onChange={handleInputChange}
                    placeholder="e.g., Google"
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Position *</label>
                  <input
                    style={styles.formInput}
                    type="text"
                    name="position"
                    value={formData.position}
                    onChange={handleInputChange}
                    placeholder="e.g., Senior React Developer"
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Location</label>
                  <input
                    style={styles.formInput}
                    type="text"
                    name="location"
                    value={formData.location}
                    onChange={handleInputChange}
                    placeholder="e.g., Remote, New York"
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Applied Via</label>
                  <select
                    style={styles.formInput}
                    name="appliedVia"
                    value={formData.appliedVia}
                    onChange={handleInputChange}
                  >
                    <option value="linkedin">LinkedIn</option>
                    <option value="indeed">Indeed</option>
                    <option value="stepstone">Stepstone</option>
                    <option value="email">Email</option>
                    <option value="company-website">Company Website</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Status</label>
                  <select
                    style={styles.formInput}
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                  >
                    <option value="no-response">Keine Antwort (No Response)</option>
                    <option value="interest">Rückmeldung (Interest)</option>
                    <option value="interview">Vorstellungsgespräch (Interview)</option>
                    <option value="rejected">Abgelehnt (Rejected)</option>
                    <option value="accepted">Angeboten (Accepted)</option>
                  </select>
                </div>
              </div>
              <div style={styles.buttonGroup}>
                <button type="submit" style={styles.buttonPrimary}>
                  <Plus size={18} />
                  {editingId ? 'Update Application' : 'Add Application'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    style={{ ...styles.buttonPrimary, background: '#1e293b', color: '#e2e8f0', border: '1px solid #3b82f6' }}
                    onClick={() => {
                      setEditingId(null);
                      setFormData({
                        date: new Date().toISOString().split('T')[0],
                        company: '',
                        location: '',
                        position: '',
                        appliedVia: 'linkedin',
                        status: 'no-response'
                      });
                    }}
                  >
                    <X size={18} />
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* MANAGE APPLICATIONS TAB */}
        {activeTab === 'manage' && (
          <>
            {applications.length === 0 ? (
              <div style={styles.emptyState}>
                <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#cbd5e1' }}>No applications yet</h3>
                <p>Start by adding an application</p>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: '1.5rem' }}>
                  <button
                    onClick={handleDeleteAll}
                    style={{
                      padding: '0.75rem 1.5rem',
                      backgroundColor: '#ef4444',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: '600',
                      fontSize: '1rem',
                      transition: 'all 0.3s ease',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem'
                    }}
                  >
                    <Trash2 size={18} />
                    Delete All Entries
                  </button>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={styles.table}>
                  <thead style={styles.tableHeader}>
                    <tr>
                      <th style={styles.tableHeaderCell}>Date</th>
                      <th style={styles.tableHeaderCell}>Company</th>
                      <th style={styles.tableHeaderCell}>Position</th>
                      <th style={styles.tableHeaderCell}>Location</th>
                      <th style={styles.tableHeaderCell}>Applied Via</th>
                      <th style={styles.tableHeaderCell}>Status</th>
                      <th style={styles.tableHeaderCell}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...applications].reverse().map(app => (
                      <tr key={app.id}>
                        <td style={styles.tableCell}>{new Date(app.date).toLocaleDateString()}</td>
                        <td style={{ ...styles.tableCell, fontWeight: '600' }}>{app.company}</td>
                        <td style={styles.tableCell}>{app.position}</td>
                        <td style={styles.tableCell}>{app.location || '-'}</td>
                        <td style={{ ...styles.tableCell, textTransform: 'capitalize', color: '#94a3b8' }}>
                          {app.appliedVia}
                        </td>
                        <td style={styles.tableCell}>
                          <span style={getStatusBadgeStyle(app.status)}>
                            {getStatusLabel(app.status)}
                          </span>
                        </td>
                        <td style={styles.tableCell}>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button
                              onClick={() => handleEdit(app)}
                              style={{
                                padding: '0.4rem 0.6rem',
                                background: 'none',
                                border: '1px solid #3b82f6',
                                color: '#60a5fa',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease'
                              }}
                              title="Edit"
                            >
                              <Edit2 size={16} />
                            </button>
                            <button
                              onClick={() => handleDelete(app.id)}
                              style={{
                                padding: '0.4rem 0.6rem',
                                background: 'none',
                                border: '1px solid #ef4444',
                                color: '#ef4444',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease'
                              }}
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </>
        )}

        {/* IMPORT/EXPORT TAB */}
        {activeTab === 'import' && (
          <>
            <div style={{
              background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
              border: '2px dashed #3b82f6',
              borderRadius: '12px',
              padding: '2rem',
              textAlign: 'center',
              marginBottom: '2rem'
            }}>
              <h2 style={{ marginBottom: '1rem', fontSize: '1.3rem' }}>Import from CSV</h2>
              <p style={{ marginBottom: '1rem', color: '#94a3b8' }}>
                Upload a CSV file with columns: date, company, location, position, applied via, status
              </p>
              <label style={{
                cursor: 'pointer',
                color: '#60a5fa',
                textDecoration: 'underline'
              }}>
                📁 Choose CSV File
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleCSVImport}
                  style={{ display: 'none' }}
                />
              </label>
              <div style={{ marginTop: '1rem', color: '#64748b', fontSize: '0.9rem' }}>
                <p>Example CSV format:</p>
                <code style={{
                  display: 'block',
                  backgroundColor: '#0f172a',
                  padding: '0.75rem',
                  borderRadius: '6px',
                  overflow: 'auto',
                  marginTop: '0.5rem'
                }}>
                  date,company,location,position,applied via,status<br/>
                  2024-01-15,Google,Remote,Software Engineer,linkedin,interview<br/>
                  2024-01-16,Microsoft,Seattle,PM,indeed,rejected
                </code>
              </div>
            </div>

            {applications.length > 0 && (
              <div style={styles.formContainer}>
                <h2 style={{ marginBottom: '1rem', fontSize: '1.3rem' }}>Export Data</h2>
                <button
                  style={styles.buttonPrimary}
                  onClick={() => {
                    const headers = ['date', 'company', 'location', 'position', 'applied via', 'status'];
                    const csv = [
                      headers.join(','),
                      ...applications.map(app =>
                        [
                          app.date,
                          `"${app.company}"`,
                          `"${app.location}"`,
                          `"${app.position}"`,
                          app.appliedVia,
                          app.status
                        ].join(',')
                      )
                    ].join('\n');

                    const element = document.createElement('a');
                    element.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv));
                    element.setAttribute('download', `job-applications-${new Date().toISOString().split('T')[0]}.csv`);
                    element.style.display = 'none';
                    document.body.appendChild(element);
                    element.click();
                    document.body.removeChild(element);
                  }}
                >
                  <Download size={18} />
                  Download as CSV
                </button>
                <p style={{ marginTop: '1rem', color: '#94a3b8' }}>
                  {applications.length} applications ready to export
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default JobTracker;