# 匹配逻辑与历史记录实现说明

## 概述

本文档说明了Christmas Link系统中的Secret Santa匹配算法和基于角色的历史记录访问控制实现。

## 一、Secret Santa 匹配算法

### 1.1 算法原理

实现了标准的Secret Santa匹配逻辑，确保每个人都能获得另一个人的信息（不会匹配到自己）。

### 1.2 实现细节

**文件位置**: `backend/services/pool_service.go` (lines 369-429)

**核心逻辑**:
```go
// 1. 创建循环排列
shuffled := make([]models.PoolUser, len(users))
copy(shuffled, users)

// 2. 使用 random.org API 获取真随机数
randomNums := getRandomNumbers(len(users))

// 3. 检查并修正自我匹配
for i := 0; i < len(shuffled); i++ {
    if shuffled[i].ID == users[i].ID {
        // 与下一个位置交换（循环处理）
        nextIdx := (i + 1) % len(shuffled)
        shuffled[i], shuffled[nextIdx] = shuffled[nextIdx], shuffled[i]
    }
}
```

**特点**:
- ✅ 每个人都会获得另一个人的信息
- ✅ 不会出现自我匹配
- ✅ 使用 random.org 提供真随机性
- ✅ 后备方案：如果 API 失败，使用 Go 的伪随机数生成器

### 1.3 匹配结果存储

匹配结果保存在以下表中：
- **MatchRecord**: 记录整体匹配信息（池名称、用户总数、时间等）
- **MatchPair**: 记录每个配对关系（User1 → User2）

## 二、基于角色的历史记录访问控制

### 2.1 角色定义

1. **普通用户** (cn + cnKey 认证)
   - 只能查看自己参与的匹配记录
   - 只能看到匹配对象的**非敏感信息**（排除 cn 和 cnKey）
   
2. **管理员** (JWT Token 认证)
   - 可以查看所有匹配记录
   - 可以看到所有用户的**完整信息**（包括 cn 和 cnKey）

### 2.2 实现的服务方法

**文件位置**: `backend/services/history_service.go`

#### 2.2.1 GetHistoryByUser (普通用户)

```go
func (s *HistoryService) GetHistoryByUser(cn, cnKey string) ([]models.HistoryRecord, error)
```

**功能**:
- 验证 cnKey 是否有效
- 返回用户参与的所有匹配记录列表（不含详细数据）

**验证逻辑**:
1. 查找所有使用该 cnKey 的匹配池
2. 查找这些池中的所有匹配记录
3. 过滤出用户参与的记录

#### 2.2.2 GetUserMatchDetails (普通用户)

```go
func (s *HistoryService) GetUserMatchDetails(recordID uint, cn, cnKey string) (*models.MatchResult, error)
```

**功能**:
- 获取指定匹配记录的详细信息
- 验证用户身份（cn + cnKey）
- **过滤敏感字段**（cn 和 cnKey）

**返回数据示例**:
```json
{
  "poolName": "2023圣诞节匹配",
  "totalUsers": 10,
  "pairs": [
    {
      "pair": 1,
      "user1": "Alice",  // 当前用户
      "user2": "Bob",    // 匹配对象的昵称
      "user1Data": {...}, // 当前用户的完整数据
      "user2Data": {      // 匹配对象的过滤数据（不包含cn和cnKey）
        "email": "bob@example.com",
        "wish": "想要一本书",
        "address": "..."
        // 注意：cn 和 cnKey 字段已被过滤
      }
    }
  ],
  "timestamp": "2023-12-20 15:30:00"
}
```

#### 2.2.3 filterSensitiveFields (辅助方法)

```go
func (s *HistoryService) filterSensitiveFields(data map[string]interface{}) map[string]interface{}
```

**功能**:
- 从用户数据中移除敏感字段（cn 和 cnKey）
- 保留其他所有自定义字段

#### 2.2.4 GetFullHistory (管理员)

```go
func (s *HistoryService) GetFullHistory() ([]models.HistoryRecord, error)
```

**功能**:
- 返回所有匹配记录（无过滤）
- 仅限管理员使用（需要 JWT Token）

## 三、API 路由说明

### 3.1 普通用户路由

| 方法 | 路径 | 功能 | 认证方式 |
|------|------|------|----------|
| POST | `/api/history` | 获取用户的历史记录列表 | cn + cnKey (Body) |
| POST | `/api/history/:id/details` | 获取单个匹配的详细信息 | cn + cnKey (Body) |

**请求示例**:
```json
POST /api/history
{
  "cn": "Alice",
  "cnKey": "secret123"
}
```

```json
POST /api/history/1/details
{
  "cn": "Alice",
  "cnKey": "secret123"
}
```

### 3.2 管理员路由

| 方法 | 路径 | 功能 | 认证方式 |
|------|------|------|----------|
| GET | `/api/admin/history` | 获取完整历史记录（所有用户） | JWT Token (Header) |
| GET | `/api/admin/history/:id` | 获取单个记录的完整详情 | JWT Token (Header) |

**请求示例**:
```http
GET /api/admin/history
Authorization: Bearer <JWT_TOKEN>
```

## 四、数据安全保障

### 4.1 敏感字段保护

普通用户查看匹配对象信息时，以下字段会被过滤：
- `cn`: 用户昵称（仅在列表中显示，详情中过滤）
- `cnKey`: 池密钥（绝对不会返回给普通用户）

### 4.2 认证验证

1. **普通用户**:
   - 必须提供正确的 `cn` 和 `cnKey` 组合
   - cnKey 必须与匹配池的 cnKey 一致
   - 只能查看自己参与的匹配

2. **管理员**:
   - 必须通过 `/api/admin/login` 登录获取 JWT Token
   - Token 有效期 72 小时
   - 使用 middleware.AuthMiddleware() 保护所有管理员路由

### 4.3 错误处理

- `invalid cn_key`: cnKey 不正确或不存在
- `user not found in this match record`: 用户未参与该匹配
- `record not found`: 匹配记录不存在
- `pool not found`: 匹配池不存在

## 五、数据库模型

### 5.1 MatchPool (匹配池)

```go
type MatchPool struct {
    ID          uint
    Name        string
    Description string
    CnKey       string    // 池密钥（所有用户共享）
    ValidUntil  time.Time
    Status      string    // active, expired, matched
    Fields      []PoolField
    Users       []PoolUser
}
```

### 5.2 MatchRecord (匹配记录)

```go
type MatchRecord struct {
    ID          uint
    PoolID      uint
    PoolName    string
    TotalUsers  int
    PairsCount  int
    HasLoneUser bool
    Status      string
    MatchedAt   time.Time
    Pairs       []MatchPair
}
```

### 5.3 MatchPair (配对)

```go
type MatchPair struct {
    ID         uint
    RecordID   uint
    PairNumber int
    User1ID    uint
    User2ID    *uint          // NULL 表示轮空（不应该发生在 Secret Santa 中）
    User1Data  json.RawMessage // User1 的完整信息
    User2Data  json.RawMessage // User2 的完整信息
}
```

## 六、前端集成建议

### 6.1 普通用户历史记录页面

**步骤**:
1. 用户输入 `cn` 和 `cnKey`
2. 调用 `POST /api/history` 获取历史记录列表
3. 显示匹配记录列表（池名称、日期、参与人数等）
4. 用户点击某个记录查看详情
5. 调用 `POST /api/history/:id/details` 获取该记录的匹配详情
6. 显示匹配对象的信息（已过滤敏感字段）

**UI 示例**:
```
+----------------------------------+
| 我的匹配历史                     |
+----------------------------------+
| 输入验证信息：                   |
| 昵称(CN): [________]             |
| 密钥(CN Key): [________]         |
| [查询历史记录]                   |
+----------------------------------+
| 历史记录列表：                   |
|                                  |
| 📅 2023-12-20 15:30             |
| 🎄 2023圣诞节匹配               |
| 👥 10人参与                      |
| [查看详情]                       |
|                                  |
| 📅 2023-12-15 10:00             |
| 🎄 公司年会匹配                  |
| 👥 25人参与                      |
| [查看详情]                       |
+----------------------------------+
```

**详情页示例**:
```
+----------------------------------+
| 匹配详情                         |
+----------------------------------+
| 池名称: 2023圣诞节匹配           |
| 匹配时间: 2023-12-20 15:30       |
| 参与人数: 10人                   |
+----------------------------------+
| 🎁 你的匹配对象：Bob             |
+----------------------------------+
| 邮箱: bob@example.com            |
| 愿望: 想要一本书                 |
| 地址: 北京市朝阳区...            |
| 电话: 138****1234                |
+----------------------------------+
| ⚠️ 请注意保护对象的隐私信息      |
+----------------------------------+
```

### 6.2 管理员历史记录页面

**步骤**:
1. 管理员登录获取 JWT Token
2. 调用 `GET /api/admin/history` 获取所有历史记录
3. 显示完整的历史记录列表
4. 点击某个记录查看完整详情
5. 调用 `GET /api/admin/history/:id` 获取该记录的完整信息（包括所有配对）

## 七、测试建议

### 7.1 普通用户测试

```bash
# 1. 获取历史记录列表
curl -X POST http://localhost:7776/api/history \
  -H "Content-Type: application/json" \
  -d '{"cn": "Alice", "cnKey": "secret123"}'

# 2. 获取匹配详情
curl -X POST http://localhost:7776/api/history/1/details \
  -H "Content-Type: application/json" \
  -d '{"cn": "Alice", "cnKey": "secret123"}'
```

### 7.2 管理员测试

```bash
# 1. 管理员登录
curl -X POST http://localhost:7776/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"username": "SCVG", "password": "QiShiJi7776"}'

# 2. 获取完整历史记录
curl -X GET http://localhost:7776/api/admin/history \
  -H "Authorization: Bearer <JWT_TOKEN>"

# 3. 获取单个记录详情
curl -X GET http://localhost:7776/api/admin/history/1 \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

## 八、注意事项

1. **CnKey 设计**:
   - 每个池有一个 CnKey，所有加入该池的用户共享这个 CnKey
   - 用户需要知道 CnKey 才能加入池
   - 用户需要提供 CnKey 才能查看自己的匹配历史

2. **数据过滤**:
   - 过滤是在服务层 (`history_service.go`) 完成的
   - 确保敏感数据不会发送到前端
   - 管理员看到的是未过滤的原始数据

3. **性能优化**:
   - 历史记录查询包含数据库 JOIN 操作
   - 建议在生产环境中添加适当的索引
   - 考虑对热门查询使用 Redis 缓存

4. **安全建议**:
   - CnKey 应该是随机生成的强密码
   - JWT Secret 应该使用高强度随机字符串
   - 生产环境应使用 HTTPS
   - 考虑添加请求频率限制

## 九、更新日志

**2024-01-XX**:
- ✅ 实现 Secret Santa 匹配算法
- ✅ 添加基于角色的历史记录访问控制
- ✅ 创建 GetUserMatchDetails 方法（普通用户专用）
- ✅ 实现 filterSensitiveFields 敏感字段过滤
- ✅ 更新 GetHistoryByUser 支持 cnKey 验证
- ✅ 添加新的 API 路由：POST /api/history/:id/details
- ✅ 更新路由日志显示

---

**文档版本**: 1.0  
**最后更新**: 2024-01-XX  
**维护者**: GitHub Copilot
