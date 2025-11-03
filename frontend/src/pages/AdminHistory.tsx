import React, { useState, useEffect } from 'react';
import { useAdmin } from '../contexts/AdminContext';
import { useRouter } from '../components/Router';
import '../styles/History.css';

interface MatchRecord {
  id: number;
  poolName: string;
  matchDate: string;
  totalUsers: number;
  pairsCount: number;
  hasLoneUser: boolean;
  status: 'completed' | 'in_progress';
}

interface MatchPair {
  pair: number;
  user1: string;
  user2?: string;
  user1Data: { [key: string]: any };
  user2Data?: { [key: string]: any };
}

interface MatchDetails {
  pairs: MatchPair[];
}

const AdminHistory: React.FC = () => {
  const [selectedRecord, setSelectedRecord] = useState<MatchRecord | null>(null);
  const [records, setRecords] = useState<MatchRecord[]>([]);
  const [matchDetails, setMatchDetails] = useState<MatchDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { logout } = useAdmin();
  const { navigate } = useRouter();

  // 解析时间字符串的辅助函数
  const parseDateTime = (dateTimeStr: string): Date => {
    const isoString = dateTimeStr.replace(' ', 'T');
    return new Date(isoString);
  };

  useEffect(() => {
    fetchAdminHistory();
  }, []);

  const fetchAdminHistory = async () => {
    setLoading(true);
    setError(null);

    try {
      const { api } = await import('../config/api');
      const response = await api.getAdminHistory();
      
      if (response.data.success && Array.isArray(response.data.data)) {
        setRecords(response.data.data);
      } else {
        setError(response.data.message || '获取管理员历史记录失败');
      }
    } catch (error) {
      console.error('获取管理员历史记录错误:', error);
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const fetchMatchDetails = async (recordId: number) => {
    try {
      const { api } = await import('../config/api');
      const response = await api.getHistoryById(recordId);
      
      if (response.data.success && response.data.data) {
        setMatchDetails(response.data.data);
      } else {
        setError(response.data.message || '获取匹配详情失败');
      }
    } catch (error) {
      console.error('获取匹配详情错误:', error);
      setError('获取匹配详情失败');
    }
  };

  const handleRecordClick = async (record: MatchRecord) => {
    setSelectedRecord(record);
    setMatchDetails(null);
    await fetchMatchDetails(record.id);
  };

  const handleLogout = () => {
    logout();
    navigate('/admin');
  };

  const handleDeleteRecord = async (recordId: number, recordName: string) => {
    if (!window.confirm(`确定要删除历史记录"${recordName}"吗？\n\n此操作将永久删除该记录及其所有配对信息，且无法恢复！`)) {
      return;
    }

    try {
      const { api } = await import('../config/api');
      const response = await api.deleteHistoryRecord(recordId);
      
      if (response.data.success) {
        // 删除成功，刷新列表
        setRecords(records.filter(r => r.id !== recordId));
        if (selectedRecord?.id === recordId) {
          setSelectedRecord(null);
          setMatchDetails(null);
        }
        alert('历史记录删除成功');
      } else {
        alert(response.data.message || '删除历史记录失败');
      }
    } catch (error: any) {
      console.error('删除历史记录错误:', error);
      const errorMsg = error.response?.data?.message || error.message || '删除历史记录失败，请稍后重试';
      if (error.response?.status === 404) {
        alert('历史记录不存在，可能已被删除');
        // 从列表中移除该记录
        setRecords(records.filter(r => r.id !== recordId));
        if (selectedRecord?.id === recordId) {
          setSelectedRecord(null);
          setMatchDetails(null);
        }
      } else if (error.response?.status === 401) {
        alert('登录已过期，请重新登录');
        navigate('/admin');
      } else {
        alert(errorMsg);
      }
    }
  };

  if (loading) {
    return (
      <div className="history-container">
        <div className="loading">加载中...</div>
      </div>
    );
  }

  return (
    <div className="history-container">
      <div className="history-header">
        <h2>管理员历史记录</h2>
        <div className="admin-controls">
          <span className="admin-badge">管理员模式</span>
          <button onClick={handleLogout} className="logout-button">
            退出管理员
          </button>
          <button 
            onClick={() => navigate('/history')} 
            className="secondary-button"
          >
            查看普通模式
          </button>
        </div>
      </div>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      <div className="history-content">
        <div className="history-list">
          <h3>匹配记录列表 ({records.length} 条)</h3>
          
          {records.length === 0 ? (
            <div className="empty-state">
              <p>暂无历史记录</p>
            </div>
          ) : (
            <div className="records-grid">
              {records.map((record) => (
                <div
                  key={record.id}
                  className={`record-card ${selectedRecord?.id === record.id ? 'selected' : ''}`}
                >
                  <div onClick={() => handleRecordClick(record)} style={{ flex: 1 }}>
                    <div className="record-header">
                      <h4>{record.poolName}</h4>
                      <span className="record-date">
                        {parseDateTime(record.matchDate).toLocaleString('zh-CN')}
                      </span>
                    </div>
                    <div className="record-stats">
                      <span>总用户: {record.totalUsers}</span>
                      <span>配对数: {record.pairsCount}</span>
                      {record.hasLoneUser && <span className="lone-user">有单独用户</span>}
                    </div>
                  </div>
                  <div className="record-actions">
                    <button
                      className="delete-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteRecord(record.id, record.poolName);
                      }}
                      title="删除历史记录"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedRecord && (
          <div className="history-details">
            <div className="details-header">
              <h3>{selectedRecord.poolName} - 匹配详情</h3>
              <span className="admin-notice">（管理员完整视图）</span>
            </div>

            {matchDetails ? (
              <div className="match-results">
                <h4>匹配结果</h4>
                {matchDetails.pairs.map((pair, index) => (
                  <div key={index} className="pair-card admin-pair">
                    <div className="pair-header">
                      <h5>配对 {pair.pair}</h5>
                    </div>
                    <div className="pair-users">
                      <div className="user-info">
                        <h6>用户1: {pair.user1}</h6>
                        <div className="user-data">
                          {Object.entries(pair.user1Data).map(([key, value]) => (
                            <div key={key} className="data-item">
                              <span className="data-key">{key}:</span>
                              <span className="data-value">{String(value)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      {pair.user2 && pair.user2Data && (
                        <div className="user-info">
                          <h6>用户2: {pair.user2}</h6>
                          <div className="user-data">
                            {Object.entries(pair.user2Data).map(([key, value]) => (
                              <div key={key} className="data-item">
                                <span className="data-key">{key}:</span>
                                <span className="data-value">{String(value)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="loading">加载匹配详情中...</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminHistory;
