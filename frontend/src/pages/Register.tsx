import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../config/api';
import { useAdmin } from '../contexts/AdminContext';
import '../styles/Register.css';

interface PoolField {
  id?: number;
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'email' | 'url' | 'password';
  required: boolean;
  order: number;
}

interface Pool {
  id: number;
  name: string;
  description: string;
  userCount: number;
  validUntil: string;
  status: 'active' | 'expired' | 'matched';
  fields: PoolField[];
}

const Register: React.FC = () => {
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();
  const [activeTab, setActiveTab] = useState<'join' | 'create'>('join');
  const [pools, setPools] = useState<Pool[]>([]);
  const [selectedPool, setSelectedPool] = useState<Pool | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // 加入匹配池的表单数据
  const [joinForm, setJoinForm] = useState<{
    poolId: string;
    cn: string;
    cnKey: string;
    [key: string]: string;
  }>({
    poolId: '',
    cn: '',
    cnKey: ''
  });

  // 创建匹配池的表单数据（仅管理员）
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    validDays: 30,
    fields: [] as Array<{ name: string; label: string; type: string; required: boolean }>
  });

  useEffect(() => {
    loadPools();
  }, []);

  const loadPools = async () => {
    try {
      const response = await api.getPools();
      const poolsData = response.data?.data || response.data || [];
      
      // 只显示活跃的匹配池
      const activePools = Array.isArray(poolsData) 
        ? poolsData.filter((pool: Pool) => pool.status === 'active')
        : [];
      
      setPools(activePools);
    } catch (error) {
      console.error('获取匹配池列表失败:', error);
      setError('无法加载匹配池列表，请稍后重试');
    }
  };

  // 处理匹配池选择
  const handlePoolSelect = (poolId: string) => {
    const pool = pools.find(p => p.id === parseInt(poolId));
    setSelectedPool(pool || null);
    
    // 重置表单，只保留cn和cnKey
    const newForm: any = {
      poolId,
      cn: '',
      cnKey: ''
    };
    
    // 为其他字段初始化空值
    if (pool && pool.fields) {
      pool.fields.forEach(field => {
        if (field.name !== 'cn' && field.name !== 'cnKey') {
          newForm[field.name] = '';
        }
      });
    }
    
    setJoinForm(newForm);
  };

  const handleJoinPool = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (!selectedPool) {
        throw new Error('请选择匹配池');
      }

      // 提取cn和cnKey
      const { poolId, cn, cnKey, ...userData } = joinForm;

      // 验证必填字段
      if (!cn || !cnKey) {
        throw new Error('昵称和密钥为必填项');
      }

      // 验证其他必填字段
      if (selectedPool.fields) {
        for (const field of selectedPool.fields) {
          if (field.required && field.name !== 'cn' && field.name !== 'cnKey') {
            if (!userData[field.name] || userData[field.name].trim() === '') {
              throw new Error(`字段 "${field.label}" 为必填项`);
            }
          }
        }
      }

      const response = await api.joinPool({
        poolId: parseInt(poolId),
        cn: cn.trim(),
        cnKey: cnKey.trim(),
        userData: userData
      });

      if (response.data?.success) {
        setSuccess('成功加入匹配池！');
        setTimeout(() => {
          navigate('/history');
        }, 2000);
      } else {
        throw new Error(response.data?.message || '加入匹配池失败');
      }
    } catch (error: any) {
      console.error('加入匹配池失败:', error);
      setError(error.response?.data?.message || error.message || '加入匹配池失败，请检查输入信息');
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePool = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await api.createPool({
        name: createForm.name,
        description: createForm.description,
        validDays: createForm.validDays,
        fields: createForm.fields
      });

      if (response.data?.success) {
        setSuccess('成功创建匹配池！');
        setCreateForm({ name: '', description: '', validDays: 30, fields: [] });
        await loadPools();
        setActiveTab('join');
      } else {
        throw new Error(response.data?.message || '创建匹配池失败');
      }
    } catch (error: any) {
      console.error('创建匹配池失败:', error);
      setError(error.response?.data?.message || error.message || '创建匹配池失败');
    } finally {
      setLoading(false);
    }
  };

  // 添加自定义字段
  const addCustomField = () => {
    setCreateForm({
      ...createForm,
      fields: [
        ...createForm.fields,
        { name: '', label: '', type: 'text', required: false }
      ]
    });
  };

  // 删除自定义字段
  const removeCustomField = (index: number) => {
    setCreateForm({
      ...createForm,
      fields: createForm.fields.filter((_, i) => i !== index)
    });
  };

  // 更新自定义字段
  const updateCustomField = (index: number, field: Partial<typeof createForm.fields[0]>) => {
    const newFields = [...createForm.fields];
    newFields[index] = { ...newFields[index], ...field };
    setCreateForm({ ...createForm, fields: newFields });
  };

  return (
    <div className="register-container">
      <div className="register-card">
        <h1 className="register-title">🎁 匹配池管理</h1>
        
        <div className="tab-container">
          <button
            className={`tab-button ${activeTab === 'join' ? 'active' : ''}`}
            onClick={() => setActiveTab('join')}
          >
            加入匹配池
          </button>
          {isAdmin && (
            <button
              className={`tab-button ${activeTab === 'create' ? 'active' : ''}`}
              onClick={() => setActiveTab('create')}
            >
              创建匹配池
            </button>
          )}
        </div>

        {error && (
          <div className="message error-message">
            ❌ {error}
          </div>
        )}

        {success && (
          <div className="message success-message">
            ✅ {success}
          </div>
        )}

        {activeTab === 'join' && (
          <form className="register-form" onSubmit={handleJoinPool}>
            <div className="form-group">
              <label htmlFor="poolId">选择匹配池 *</label>
              <select
                id="poolId"
                value={joinForm.poolId}
                onChange={(e) => handlePoolSelect(e.target.value)}
                required
              >
                <option value="">-- 请选择匹配池 --</option>
                {pools.map(pool => (
                  <option key={pool.id} value={pool.id}>
                    {pool.name} ({pool.userCount}人) - {pool.description}
                  </option>
                ))}
              </select>
            </div>

            {selectedPool && selectedPool.fields && (
              <>
                {selectedPool.fields
                  .sort((a, b) => a.order - b.order)
                  .map((field) => (
                    <div key={field.name} className="form-group">
                      <label htmlFor={field.name}>
                        {field.label} {field.required && '*'}
                      </label>
                      {field.type === 'textarea' ? (
                        <textarea
                          id={field.name}
                          value={joinForm[field.name] || ''}
                          onChange={(e) => setJoinForm({ ...joinForm, [field.name]: e.target.value })}
                          placeholder={`请输入${field.label}`}
                          required={field.required}
                          rows={3}
                        />
                      ) : (
                        <input
                          type={field.type}
                          id={field.name}
                          value={joinForm[field.name] || ''}
                          onChange={(e) => setJoinForm({ ...joinForm, [field.name]: e.target.value })}
                          placeholder={`请输入${field.label}`}
                          required={field.required}
                        />
                      )}
                      {field.name === 'cn' && (
                        <small>用于匹配时识别你的身份</small>
                      )}
                      {field.name === 'cnKey' && (
                        <small>用于查看匹配结果，请牢记此密钥</small>
                      )}
                    </div>
                  ))}
              </>
            )}

            <button 
              type="submit" 
              className="submit-button"
              disabled={loading || !selectedPool}
            >
              {loading ? '加入中...' : '加入匹配池'}
            </button>
          </form>
        )}

        {activeTab === 'create' && isAdmin && (
          <form className="register-form" onSubmit={handleCreatePool}>
            <div className="admin-notice">
              <span className="admin-icon">👑</span>
              <span>管理员功能</span>
            </div>

            <div className="form-group">
              <label htmlFor="name">匹配池名称 *</label>
              <input
                type="text"
                id="name"
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                placeholder="例如：2024圣诞礼物交换"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="description">描述 *</label>
              <textarea
                id="description"
                value={createForm.description}
                onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                placeholder="描述这个匹配池的用途和规则"
                rows={3}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="validDays">有效天数</label>
              <input
                type="number"
                id="validDays"
                value={createForm.validDays}
                onChange={(e) => setCreateForm({ ...createForm, validDays: parseInt(e.target.value) })}
                min="1"
                max="365"
              />
              <small>匹配池的有效期（天数）</small>
            </div>

            {/* 自定义字段配置 */}
            <div className="custom-fields-section">
              <h3>自定义字段配置</h3>
              <p className="field-note">注意：系统默认包含"昵称 (CN)"和"密钥 (CN Key)"两个必填字段</p>
              
              {createForm.fields.map((field, index) => (
                <div key={index} className="custom-field-item">
                  <div className="field-header">
                    <h4>字段 {index + 1}</h4>
                    <button
                      type="button"
                      className="remove-field-btn"
                      onClick={() => removeCustomField(index)}
                    >
                      ✕ 删除
                    </button>
                  </div>
                  
                  <div className="field-row">
                    <div className="form-group">
                      <label>字段名称 (英文) *</label>
                      <input
                        type="text"
                        value={field.name}
                        onChange={(e) => updateCustomField(index, { name: e.target.value })}
                        placeholder="例如：phone"
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>显示标签 *</label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => updateCustomField(index, { label: e.target.value })}
                        placeholder="例如：联系电话"
                        required
                      />
                    </div>
                  </div>
                  
                  <div className="field-row">
                    <div className="form-group">
                      <label>字段类型 *</label>
                      <select
                        value={field.type}
                        onChange={(e) => updateCustomField(index, { type: e.target.value })}
                        required
                      >
                        <option value="text">文本</option>
                        <option value="textarea">多行文本</option>
                        <option value="number">数字</option>
                        <option value="email">邮箱</option>
                        <option value="url">网址</option>
                      </select>
                    </div>
                    
                    <div className="form-group checkbox-group">
                      <label>
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) => updateCustomField(index, { required: e.target.checked })}
                        />
                        <span>必填字段</span>
                      </label>
                    </div>
                  </div>
                </div>
              ))}
              
              <button
                type="button"
                className="add-field-btn"
                onClick={addCustomField}
              >
                ➕ 添加自定义字段
              </button>
            </div>

            <button 
              type="submit" 
              className="submit-button admin-button"
              disabled={loading}
            >
              {loading ? '创建中...' : '创建匹配池'}
            </button>
          </form>
        )}

        <div className="register-footer">
          <button 
            className="back-button"
            onClick={() => navigate('/home')}
          >
            ← 返回首页
          </button>
        </div>
      </div>
    </div>
  );
};

export default Register;
