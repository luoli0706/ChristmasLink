import React, { useState } from 'react';
import { api } from '../config/api';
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

interface MatchDetails {
  poolName: string;
  totalUsers: number;
  pairs: Array<{
    pair: number;
    user1: string;
    user2: string;
    user1Data: Record<string, any>;
    user2Data: Record<string, any>;
  }>;
  timestamp: string;
}

const History: React.FC = () => {
  const [cn, setCn] = useState('');
  const [cnKey, setCnKey] = useState('');
  const [records, setRecords] = useState<MatchRecord[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<MatchRecord | null>(null);
  const [matchDetails, setMatchDetails] = useState<MatchDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setRecords([]);
    setSelectedRecord(null);
    setMatchDetails(null);

    try {
      const response = await api.getHistory({ cn, cnKey });
      if (response.data.success) {
        setRecords(response.data.data || []);
      } else {
        setError(response.data.message);
      }
    } catch (err) {
      setError('查询历史记录失败，请检查您的输入或稍后重试。');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = async (record: MatchRecord) => {
    setSelectedRecord(record);
    setDetailsLoading(true);
    setError(null);

    try {
      const response = await api.getUserMatchDetails(record.id, { cn, cnKey });
      if (response.data.success) {
        setMatchDetails(response.data.data);
      } else {
        setError(response.data.message);
      }
    } catch (err) {
      setError('获取匹配详情失败，请稍后重试。');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleBackToList = () => {
    setSelectedRecord(null);
    setMatchDetails(null);
  };

  return (
    <div className="history-container">
      <h2>查询您的匹配历史</h2>
      <form onSubmit={handleSearch} className="history-form">
        <div className="form-group">
          <label htmlFor="cn">CN</label>
          <input
            id="cn"
            type="text"
            value={cn}
            onChange={(e) => setCn(e.target.value)}
            required
            placeholder="请输入您的CN"
          />
        </div>
        <div className="form-group">
          <label htmlFor="cnKey">CN Key</label>
          <input
            id="cnKey"
            type="text"
            value={cnKey}
            onChange={(e) => setCnKey(e.target.value)}
            required
            placeholder="请输入匹配池的CN Key"
          />
        </div>
        <button type="submit" disabled={loading}>
          {loading ? '查询中...' : '查询'}
        </button>
      </form>

      {error && <p className="error-message">{error}</p>}

      {records.length > 0 && !selectedRecord && (
        <div className="records-list">
          <h3>您的匹配结果</h3>
          {records.map(record => (
            <div key={record.id} className="record-card">
              <h4>{record.poolName}</h4>
              <p>匹配日期: {new Date(record.matchDate).toLocaleString()}</p>
              <p>匹配状态: {record.status}</p>
              <button 
                onClick={() => handleViewDetails(record)}
                className="view-details-btn"
              >
                查看匹配详情
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedRecord && (
        <div className="match-details-container">
          <button onClick={handleBackToList} className="back-btn">
            ← 返回列表
          </button>
          <h3>匹配详情 - {selectedRecord.poolName}</h3>
          <p className="match-date">匹配时间: {new Date(selectedRecord.matchDate).toLocaleString()}</p>

          {detailsLoading ? (
            <div className="loading-spinner">加载中...</div>
          ) : matchDetails ? (
            <div className="match-info">
              <div className="your-match-card">
                <h4>🎁 您的匹配对象</h4>
                {matchDetails.pairs.length > 0 && matchDetails.pairs[0].user2Data ? (
                  <div className="partner-details">
                    {Object.entries(matchDetails.pairs[0].user2Data)
                      .filter(([key]) => key !== 'cn' && key !== 'cnKey')
                      .map(([key, value]) => (
                        <div key={key} className="detail-row">
                          <span className="detail-label">{key}:</span>
                          <span className="detail-value">{String(value)}</span>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p>暂无匹配对象信息</p>
                )}
                <div className="privacy-note">
                  <p>🎭 为保护隐私，对方的昵称和密钥已隐藏</p>
                </div>
              </div>
            </div>
          ) : (
            <p>暂无详情数据</p>
          )}
        </div>
      )}
    </div>
  );
};

export default History;
