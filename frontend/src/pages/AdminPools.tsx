import React, { useState, useEffect } from 'react';
import { api } from '../config/api';
import '../styles/AdminPools.css';

interface Pool {
  id: number;
  name: string;
  description: string;
  cnKey: string;
  validUntil: string;
  status: string;
  cooldownTime: number;
  userCount?: number;
}

interface PoolUser {
  id: number;
  poolId: number;
  parsedUserData: { [key: string]: any };
  joinedAt: string;
}

const AdminPools: React.FC = () => {
  const [pools, setPools] = useState<Pool[]>([]);
  const [selectedPool, setSelectedPool] = useState<Pool | null>(null);
  const [poolUsers, setPoolUsers] = useState<PoolUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPools();
  }, []);

  const fetchPools = async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('🔍 开始获取匹配池列表...');
      const response = await api.getPools();
      console.log('📦 匹配池API响应:', response);
      
      if (response.data.success && Array.isArray(response.data.data)) {
        console.log('✅ 成功获取匹配池:', response.data.data);
        setPools(response.data.data);
      } else {
        const errorMsg = response.data.message || '获取匹配池列表失败';
        console.error('❌ 获取失败:', errorMsg);
        setError(errorMsg);
      }
    } catch (error: any) {
      console.error('❌ 获取匹配池列表错误:', error);
      
      if (error.response?.status === 401) {
        setError('未授权访问，请先登录管理员账号');
      } else {
        setError('网络错误，请稍后重试');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchPoolUsers = async (poolId: number) => {
    setUsersLoading(true);
    try {
      console.log(`🔍 获取匹配池 ${poolId} 的用户列表...`);
      const response = await api.getPoolById(poolId.toString());
      console.log('📦 用户列表响应:', response);
      
      if (response.data.success && response.data.data) {
        const users = response.data.data.users || [];
        console.log('✅ 成功获取用户列表:', users);
        setPoolUsers(users);
      } else {
        const errorMsg = response.data.message || '获取用户列表失败';
        console.error('❌ 获取用户失败:', errorMsg);
        setError(errorMsg);
      }
    } catch (error: any) {
      console.error('❌ 获取用户列表错误:', error);
      
      if (error.response?.status === 401) {
        setError('未授权访问，请先登录管理员账号');
      } else {
        setError('获取用户列表失败');
      }
    } finally {
      setUsersLoading(false);
    }
  };

  const handlePoolClick = async (pool: Pool) => {
    console.log('🎱 选择匹配池:', pool);
    setSelectedPool(pool);
    setPoolUsers([]);
    await fetchPoolUsers(pool.id);
  };

  const handleDeletePool = async (poolId: number, poolName: string) => {
    if (!window.confirm(`确定要删除匹配池"${poolName}"吗？\n\n此操作将永久删除该匹配池及其所有成员和字段配置，且无法恢复！`)) {
      return;
    }

    try {
      console.log(`🗑️ 删除匹配池 ${poolId}...`);
      const response = await api.deletePool(poolId);
      console.log('📦 删除响应:', response);
      
      if (response.data.success) {
        console.log('✅ 匹配池删除成功');
        setPools(pools.filter(p => p.id !== poolId));
        if (selectedPool?.id === poolId) {
          setSelectedPool(null);
          setPoolUsers([]);
        }
        alert('匹配池删除成功');
      } else {
        const errorMsg = response.data.message || '删除匹配池失败';
        console.error('❌ 删除失败:', errorMsg);
        alert(errorMsg);
      }
    } catch (error: any) {
      console.error('❌ 删除匹配池错误:', error);
      
      if (error.response?.status === 401) {
        alert('未授权操作，请先登录管理员账号');
      } else if (error.response?.status === 404) {
        alert('匹配池不存在，可能已被删除');
        setPools(pools.filter(p => p.id !== poolId));
        if (selectedPool?.id === poolId) {
          setSelectedPool(null);
          setPoolUsers([]);
        }
      } else {
        alert(error.response?.data?.message || '删除匹配池失败');
      }
    }
  };

  const handleRemoveUser = async (userId: number, userName: string) => {
    if (!selectedPool) return;

    if (!window.confirm(`确定要从匹配池"${selectedPool.name}"中移除用户"${userName}"吗？`)) {
      return;
    }

    try {
      console.log(`🗑️ 从池 ${selectedPool.id} 移除用户 ${userId}...`);
      const response = await api.deletePoolUser(selectedPool.id, userId);
      console.log('📦 移除响应:', response);
      
      if (response.data.success) {
        console.log('✅ 用户移除成功');
        setPoolUsers(poolUsers.filter(u => u.id !== userId));
        
        // 更新匹配池的用户计数
        setPools(pools.map(p => 
          p.id === selectedPool.id 
            ? { ...p, userCount: (p.userCount || 0) - 1 }
            : p
        ));
        
        alert('用户移除成功');
      } else {
        const errorMsg = response.data.message || '移除用户失败';
        console.error('❌ 移除失败:', errorMsg);
        alert(errorMsg);
      }
    } catch (error: any) {
      console.error('❌ 移除用户错误:', error);
      
      if (error.response?.status === 401) {
        alert('未授权操作，请先登录管理员账号');
      } else if (error.response?.status === 404) {
        alert('用户不存在，可能已被移除');
        setPoolUsers(poolUsers.filter(u => u.id !== userId));
      } else {
        alert(error.response?.data?.message || '移除用户失败');
      }
    }
  };

  const handleBackToList = () => {
    setSelectedPool(null);
    setPoolUsers([]);
    setError(null);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status: string) => {
    const statusMap: { [key: string]: { text: string; className: string } } = {
      active: { text: '进行中', className: 'status-active' },
      expired: { text: '已过期', className: 'status-expired' },
      matched: { text: '已匹配', className: 'status-matched' },
    };
    const info = statusMap[status] || { text: status, className: 'status-unknown' };
    return <span className={`status-badge ${info.className}`}>{info.text}</span>;
  };

  if (loading) {
    return (
      <div className="admin-pools-container">
        <div className="loading">正在加载匹配池列表...</div>
      </div>
    );
  }

  if (error && pools.length === 0) {
    return (
      <div className="admin-pools-container">
        <div className="error-message">
          <p>⚠️ {error}</p>
          <button onClick={fetchPools} className="retry-button">
            重试
          </button>
        </div>
      </div>
    );
  }

  // 显示匹配池列表
  if (!selectedPool) {
    return (
      <div className="admin-pools-container">
        <div className="page-header">
          <h1>🎱 匹配池管理</h1>
          <p className="subtitle">查看、管理所有匹配池及其成员</p>
        </div>

        {error && (
          <div className="error-banner">
            ⚠️ {error}
          </div>
        )}

        {pools.length === 0 ? (
          <div className="empty-state">
            <p>📭 暂无匹配池</p>
            <p className="hint">请在"开始匹配"页面创建新的匹配池</p>
          </div>
        ) : (
          <div className="pools-grid">
            {pools.map((pool) => (
              <div key={pool.id} className="pool-card">
                <div className="pool-card-header">
                  <h3 className="pool-name">{pool.name}</h3>
                  {getStatusBadge(pool.status)}
                </div>
                
                <p className="pool-description">{pool.description}</p>
                
                <div className="pool-info">
                  <div className="info-row">
                    <span className="label">👥 成员数量:</span>
                    <span className="value">{pool.userCount || 0}</span>
                  </div>
                  <div className="info-row">
                    <span className="label">🔑 CN Key:</span>
                    <span className="value code">{pool.cnKey}</span>
                  </div>
                  <div className="info-row">
                    <span className="label">⏰ 有效期至:</span>
                    <span className="value">{formatDate(pool.validUntil)}</span>
                  </div>
                  <div className="info-row">
                    <span className="label">⏱️ 冷却时间:</span>
                    <span className="value">{pool.cooldownTime} 小时</span>
                  </div>
                </div>

                <div className="pool-actions">
                  <button
                    className="btn-view"
                    onClick={() => handlePoolClick(pool)}
                  >
                    👁️ 查看成员
                  </button>
                  <button
                    className="btn-delete"
                    onClick={() => handleDeletePool(pool.id, pool.name)}
                  >
                    🗑️ 删除池
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 显示匹配池成员列表
  return (
    <div className="admin-pools-container">
      <div className="page-header">
        <button onClick={handleBackToList} className="back-button">
          ← 返回列表
        </button>
        <div>
          <h1>🎱 {selectedPool.name}</h1>
          <p className="subtitle">{selectedPool.description}</p>
        </div>
      </div>

      {error && (
        <div className="error-banner">
          ⚠️ {error}
        </div>
      )}

      <div className="pool-details">
        <div className="detail-section">
          <h3>📊 匹配池信息</h3>
          <div className="detail-grid">
            <div className="detail-item">
              <span className="label">状态:</span>
              {getStatusBadge(selectedPool.status)}
            </div>
            <div className="detail-item">
              <span className="label">CN Key:</span>
              <span className="value code">{selectedPool.cnKey}</span>
            </div>
            <div className="detail-item">
              <span className="label">有效期至:</span>
              <span className="value">{formatDate(selectedPool.validUntil)}</span>
            </div>
            <div className="detail-item">
              <span className="label">冷却时间:</span>
              <span className="value">{selectedPool.cooldownTime} 小时</span>
            </div>
          </div>
        </div>

        <div className="users-section">
          <h3>👥 成员列表 ({poolUsers.length})</h3>
          
          {usersLoading ? (
            <div className="loading">正在加载成员列表...</div>
          ) : poolUsers.length === 0 ? (
            <div className="empty-state">
              <p>📭 该匹配池暂无成员</p>
            </div>
          ) : (
            <div className="users-table">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>用户信息</th>
                    <th>加入时间</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {poolUsers.map((user) => (
                    <tr key={user.id}>
                      <td>{user.id}</td>
                      <td>
                        <div className="user-data">
                          {Object.entries(user.parsedUserData).map(([key, value]) => (
                            <div key={key} className="data-row">
                              <span className="data-key">{key}:</span>
                              <span className="data-value">{String(value)}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td>{formatDate(user.joinedAt)}</td>
                      <td>
                        <button
                          className="btn-remove"
                          onClick={() => handleRemoveUser(
                            user.id,
                            user.parsedUserData.cn || user.parsedUserData.name || `用户${user.id}`
                          )}
                        >
                          🗑️ 移除
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminPools;
