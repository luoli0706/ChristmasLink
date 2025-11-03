# .env 配置修复说明

## 问题诊断

你遇到的错误：
```
🔐 管理员登录尝试: 输入用户="SCVG" 配置用户="admin"
❌ 管理员登录失败: 凭证不匹配
```

**原因**：后端服务器启动时加载的 `.env` 文件中配置的是默认的 `admin/changeme`，而不是实际需要的 `SCVG/QiShiJi7776`。

## 已修复内容

### 1. 更新了 `.env` 文件
`backend/.env` 现在包含正确的管理员凭证：
```env
JWT_SECRET=your_super_secret_jwt_key_change_me
ADMIN_USERNAME=SCVG
ADMIN_PASSWORD=QiShiJi7776
```

### 2. 增强了 main.go 的调试日志
添加了环境变量加载验证，启动时会显示：
- 管理员用户名（明文，用于调试）
- 各配置项的长度（用于验证配置已加载）

## 重启后端服务器

**重要**：修改 `.env` 后必须重启后端服务器才能生效！

### 方法1：使用 start.bat（Windows）
```bash
cd backend
.\start.bat
```

### 方法2：直接运行 Go
```bash
cd backend
go run main.go
```

### 方法3：使用已编译的可执行文件
```bash
cd backend
.\christmas-link-backend.exe
```

## 验证配置已加载

重启后端后，你应该会在控制台看到类似这样的日志：

```
✅ 已加载 .env 配置
🔧 环境变量状态: ADMIN_USERNAME=SCVG (长度:4), ADMIN_PASSWORD长度:10, JWT_SECRET长度:36
🎄 Christmas Link Backend starting on http://127.0.0.1:7776
```

确认 `ADMIN_USERNAME=SCVG` 显示正确。

## 登录测试

重启后端后，使用以下凭证登录：
- **用户名**: `SCVG`
- **密码**: `QiShiJi7776`

## 常见问题排查

### Q1: 重启后仍然显示 "admin"
**A**: 检查是否重启了正确的进程。如果有多个后端进程在运行，需要全部停止后再启动。

```powershell
# 查找所有 Go 进程
Get-Process | Where-Object {$_.ProcessName -like "*go*" -or $_.ProcessName -like "*christmas*"}

# 停止所有相关进程
Stop-Process -Name "go" -Force
Stop-Process -Name "christmas-link-backend" -Force
```

### Q2: .env 文件在哪里？
**A**: `.env` 文件位于 `backend` 目录下：
```
ChristmasLink-main/
  backend/
    .env          <-- 这个文件
    .env.example  <-- 示例文件（不会被加载）
    main.go
```

### Q3: 为什么使用 godotenv.Overload()？
**A**: `Overload()` 会覆盖现有的环境变量，确保 `.env` 文件中的配置优先级最高。这对于开发环境特别有用。

### Q4: 生产环境建议
**A**: 
1. 修改 `JWT_SECRET` 为更强的随机字符串
2. 使用更复杂的管理员密码
3. 考虑使用环境变量注入而非 .env 文件

## 安全建议

1. **不要将 .env 提交到 Git**
   - `.env` 已在 `.gitignore` 中
   - 只提交 `.env.example` 作为模板

2. **定期更新密码**
   - 至少每3个月更换一次管理员密码
   - 使用强密码（大小写+数字+特殊字符）

3. **JWT_SECRET 管理**
   - 使用足够长的随机字符串（建议64字符以上）
   - 不同环境使用不同的 SECRET
   - 泄露后立即更换并使所有 token 失效

## 后续优化建议

如果需要支持多个管理员或更复杂的权限系统：

1. 在数据库中存储管理员账户
2. 密码使用 bcrypt 等算法加密存储
3. 实现角色权限系统（RBAC）
4. 添加登录日志和审计功能
5. 实现账户锁定和登录频率限制

## 配置模板

`.env` 文件模板：
```env
# JWT 签名密钥（生产环境请使用更强的随机字符串）
JWT_SECRET=your_super_secret_jwt_key_change_me

# 管理员凭证（请修改为你自己的凭证）
ADMIN_USERNAME=SCVG
ADMIN_PASSWORD=QiShiJi7776

# 可选：其他配置
# RANDOM_ORG_ENABLED=true
# LOG_LEVEL=info
```

生成强 JWT_SECRET 的方法（PowerShell）：
```powershell
-join ((65..90) + (97..122) + (48..57) + (33..47) | Get-Random -Count 64 | ForEach-Object {[char]$_})
```

---

**记住**：修改 `.env` 后必须重启后端服务器！🔄
