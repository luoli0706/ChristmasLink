package services

import (
	"christmas-link-backend/models"
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"time"

	"gorm.io/gorm"
)

// PoolService 匹配池服务
type PoolService struct {
	db            *gorm.DB
	randomService *RandomService
}

// NewPoolService 创建匹配池服务实例
func NewPoolService(db *gorm.DB) *PoolService {
	return &PoolService{
		db:            db,
		randomService: NewRandomService(),
	}
}

// CreatePool 创建匹配池
func (s *PoolService) CreatePool(req *models.CreatePoolRequest) (*models.PoolResponse, error) {
	// 设置默认冷却时间
	cooldownTime := req.CooldownTime
	if cooldownTime <= 0 {
		cooldownTime = 5 // 默认5秒
	}

	// 计算有效期
	validDays := req.ValidDays
	if validDays <= 0 {
		validDays = 30 // 默认30天
	}
	validUntil := time.Now().AddDate(0, 0, validDays)

	// 生成或使用提供的CnKey
	cnKey := req.CnKey
	if cnKey == "" {
		cnKey = s.generateCnKey()
	}

	// 创建匹配池
	pool := &models.MatchPool{
		Name:         req.Name,
		Description:  req.Description,
		CnKey:        cnKey,
		ValidUntil:   validUntil,
		CooldownTime: cooldownTime,
		Status:       "active",
	}

	// 在事务中创建匹配池和字段
	err := s.db.Transaction(func(tx *gorm.DB) error {
		// 创建匹配池
		if err := tx.Create(pool).Error; err != nil {
			return err
		}

		// 创建自定义字段（始终包含cn和cnKey）
		fields := []models.PoolField{
			{
				PoolID:     pool.ID,
				FieldName:  "cn",
				FieldLabel: "昵称 (CN)",
				FieldType:  "text",
				IsRequired: true,
				FieldOrder: 0,
			},
			{
				PoolID:     pool.ID,
				FieldName:  "cnKey",
				FieldLabel: "密钥 (CN Key)",
				FieldType:  "password",
				IsRequired: true,
				FieldOrder: 1,
			},
		}

		// 添加自定义字段
		for i, fieldDef := range req.Fields {
			fields = append(fields, models.PoolField{
				PoolID:     pool.ID,
				FieldName:  fieldDef.Name,
				FieldLabel: fieldDef.Label,
				FieldType:  fieldDef.Type,
				IsRequired: fieldDef.Required,
				FieldOrder: i + 2, // cn和cnKey占用0和1
			})
		}

		// 批量创建字段
		if err := tx.Create(&fields).Error; err != nil {
			return err
		}

		pool.Fields = fields
		return nil
	})

	if err != nil {
		return nil, err
	}

	// 构建响应格式
	response := &models.PoolResponse{
		ID:          pool.ID,
		Name:        pool.Name,
		Description: pool.Description,
		CnKey:       pool.CnKey,
		UserCount:   0, // 新创建的池用户数为0
		ValidUntil:  pool.ValidUntil.Format("2006-01-02 15:04:05"),
		Status:      pool.Status,
		Fields:      pool.Fields,
	}

	log.Printf("✅ 创建匹配池成功: %s (ID: %d, CnKey: %s, 字段数: %d)", pool.Name, pool.ID, pool.CnKey, len(pool.Fields))
	return response, nil
}

// GetPools 获取所有匹配池
func (s *PoolService) GetPools() ([]models.PoolResponse, error) {
	// 从数据库查询
	var dbPools []models.MatchPool
	if err := s.db.Preload("Fields").Find(&dbPools).Error; err != nil {
		return nil, err
	}

	// 转换为响应格式
	pools := make([]models.PoolResponse, len(dbPools))
	for i, pool := range dbPools {
		userCount := pool.GetUserCount(s.db)

		var lastMatchedAtStr *string
		if pool.LastMatchedAt != nil {
			str := pool.LastMatchedAt.Format("2006-01-02 15:04:05")
			lastMatchedAtStr = &str
		}

		pools[i] = models.PoolResponse{
			ID:            pool.ID,
			Name:          pool.Name,
			Description:   pool.Description,
			CnKey:         pool.CnKey,
			UserCount:     userCount,
			ValidUntil:    pool.ValidUntil.Format("2006-01-02 15:04:05"),
			Status:        s.getPoolStatus(&pool),
			CooldownTime:  pool.CooldownTime,
			LastMatchedAt: lastMatchedAtStr,
			Fields:        pool.Fields,
		}
	}

	log.Printf("📋 从数据库获取匹配池列表，共 %d 个池", len(pools))

	return pools, nil
}

// GetPoolByID 根据ID获取匹配池
func (s *PoolService) GetPoolByID(id uint) (*models.PoolResponse, error) {
	// 从数据库查询
	var dbPool models.MatchPool
	if err := s.db.Preload("Fields").First(&dbPool, id).Error; err != nil {
		return nil, err
	}

	userCount := dbPool.GetUserCount(s.db)

	var lastMatchedAtStr *string
	if dbPool.LastMatchedAt != nil {
		str := dbPool.LastMatchedAt.Format("2006-01-02 15:04:05")
		lastMatchedAtStr = &str
	}

	// 查询匹配池的所有用户
	var dbUsers []models.PoolUser
	if err := s.db.Where("pool_id = ?", id).Find(&dbUsers).Error; err != nil {
		log.Printf("⚠️ 获取匹配池 %d 的用户列表失败: %v", id, err)
	}

	// 转换用户数据
	users := make([]models.PoolUserResponse, 0, len(dbUsers))
	for _, dbUser := range dbUsers {
		var userData map[string]interface{}
		if err := json.Unmarshal([]byte(dbUser.UserData), &userData); err != nil {
			log.Printf("⚠️ 解析用户 %d 的数据失败: %v", dbUser.ID, err)
			continue
		}

		users = append(users, models.PoolUserResponse{
			ID:             dbUser.ID,
			PoolID:         dbUser.PoolID,
			ParsedUserData: userData,
			JoinedAt:       dbUser.JoinedAt.Format("2006-01-02 15:04:05"),
		})
	}

	pool := models.PoolResponse{
		ID:            dbPool.ID,
		Name:          dbPool.Name,
		Description:   dbPool.Description,
		CnKey:         dbPool.CnKey,
		UserCount:     userCount,
		ValidUntil:    dbPool.ValidUntil.Format("2006-01-02 15:04:05"),
		Status:        s.getPoolStatus(&dbPool),
		CooldownTime:  dbPool.CooldownTime,
		LastMatchedAt: lastMatchedAtStr,
		Fields:        dbPool.Fields,
		Users:         users,
	}

	log.Printf("📋 从数据库获取匹配池: %d, 用户数: %d", id, len(users))

	return &pool, nil
}

// JoinPool 加入匹配池
func (s *PoolService) JoinPool(req *models.JoinPoolRequest) error {
	// 检查匹配池是否存在并加载字段配置
	var pool models.MatchPool
	if err := s.db.Preload("Fields").First(&pool, req.PoolID).Error; err != nil {
		return fmt.Errorf("匹配池不存在")
	}

	// 检查匹配池状态
	if pool.IsExpired() {
		return fmt.Errorf("匹配池已过期")
	}

	// 验证必填字段
	for _, field := range pool.Fields {
		if field.IsRequired {
			// cn和cnKey从请求的顶层字段获取
			if field.FieldName == "cn" && req.Cn == "" {
				return fmt.Errorf("昵称 (CN) 为必填项")
			}
			if field.FieldName == "cnKey" && req.CnKey == "" {
				return fmt.Errorf("密钥 (CN Key) 为必填项")
			}
			// 其他字段从userData获取
			if field.FieldName != "cn" && field.FieldName != "cnKey" {
				if value, ok := req.UserData[field.FieldName]; !ok || value == nil || value == "" {
					return fmt.Errorf("字段 '%s' 为必填项", field.FieldLabel)
				}
			}
		}
	}

	// 构建完整的用户数据（包含cn和cnKey）
	fullUserData := make(map[string]interface{})
	fullUserData["cn"] = req.Cn
	fullUserData["cnKey"] = req.CnKey

	// 合并其他字段
	for k, v := range req.UserData {
		fullUserData[k] = v
	}

	// 将用户数据转换为JSON
	userData, err := json.Marshal(fullUserData)
	if err != nil {
		return fmt.Errorf("用户数据格式错误")
	}

	// 创建用户记录
	poolUser := &models.PoolUser{
		PoolID:   req.PoolID,
		UserData: userData,
	}

	if err := s.db.Create(poolUser).Error; err != nil {
		return err
	}

	log.Printf("✅ 用户 %s 加入匹配池成功: Pool %d", req.Cn, req.PoolID)
	return nil
}

// StartMatch 开始匹配
func (s *PoolService) StartMatch(req *models.StartMatchRequest) (*models.MatchResult, error) {
	// 获取匹配池信息
	var pool models.MatchPool
	if err := s.db.First(&pool, req.PoolID).Error; err != nil {
		return nil, fmt.Errorf("匹配池不存在")
	}

	log.Printf("🔍 匹配池信息: ID=%d, Name=%s, CnKey='%s'", pool.ID, pool.Name, pool.CnKey)

	// 检查匹配池状态和冷却时间
	if pool.Status == "matched" {
		if pool.LastMatchedAt != nil {
			// 正常的冷却时间检查
			cooldownDuration := time.Duration(pool.CooldownTime) * time.Second
			timeElapsed := time.Since(*pool.LastMatchedAt)

			if timeElapsed < cooldownDuration {
				remainingTime := cooldownDuration - timeElapsed
				return nil, fmt.Errorf("匹配池正在冷却中，还需等待 %.1f 秒", remainingTime.Seconds())
			}

			// 冷却时间结束，重置状态
			log.Printf("🔄 匹配池 %s 冷却时间结束，重置为active状态", pool.Name)
		} else {
			// 处理遗留数据：status为matched但LastMatchedAt为null的情况
			log.Printf("🔧 发现遗留数据：匹配池 %s 状态为matched但LastMatchedAt为null，重置为active状态", pool.Name)
		}

		pool.Status = "active"
		if err := s.db.Save(&pool).Error; err != nil {
			return nil, fmt.Errorf("重置匹配池状态失败: %v", err)
		}
	}

	// 检查匹配池是否可用
	if pool.Status != "active" {
		return nil, fmt.Errorf("匹配池当前状态不可用: %s", pool.Status)
	}

	// 获取所有用户
	var users []models.PoolUser
	if err := s.db.Where("pool_id = ?", req.PoolID).Find(&users).Error; err != nil {
		return nil, err
	}

	if len(users) < 2 {
		return nil, fmt.Errorf("用户数量不足，至少需要2个用户")
	}

	// 执行随机匹配
	pairs := s.performMatching(users)

	// 保存匹配记录
	record := &models.MatchRecord{
		PoolID:      req.PoolID,
		PoolName:    pool.Name,
		TotalUsers:  len(users),
		PairsCount:  len(pairs),
		HasLoneUser: len(users)%2 == 1,
		Status:      "completed",
	}

	now := time.Now()
	err := s.db.Transaction(func(tx *gorm.DB) error {
		// 创建匹配记录
		if err := tx.Create(record).Error; err != nil {
			return err
		}

		// 创建配对记录并更新用户匹配历史
		for _, pair := range pairs {
			pair.RecordID = record.ID

			// 在保存到数据库前，先保存解析后的数据（因为 gorm:"-" 字段不会被持久化）
			user1Data := pair.ParsedUser1Data
			user2Data := pair.ParsedUser2Data

			if err := tx.Create(&pair).Error; err != nil {
				return err
			}

			// 为每个用户创建/更新匹配历史记录
			// User1 获得 User2 的信息
			if user1Data != nil && user2Data != nil {
				user1Cn, _ := user1Data["cn"].(string)
				user1CnKey, _ := user1Data["cnKey"].(string) // 从用户数据中获取 cnKey
				user2Cn, _ := user2Data["cn"].(string)

				// 如果用户数据中没有 cnKey，使用 pool.CnKey 作为后备
				if user1CnKey == "" {
					user1CnKey = pool.CnKey
					log.Printf("⚠️ 用户 %s 的数据中没有 cnKey，使用 pool.CnKey: '%s'", user1Cn, pool.CnKey)
				}

				// 过滤敏感字段（移除 cn 和 cnKey）
				filteredPartnerData := make(map[string]interface{})
				for key, value := range user2Data {
					if key != "cn" && key != "cnKey" {
						filteredPartnerData[key] = value
					}
				}
				partnerDataJSON, _ := json.Marshal(filteredPartnerData)

				log.Printf("🔄 为用户 %s (cnKey: '%s') 创建/更新匹配历史，匹配对象: %s", user1Cn, user1CnKey, user2Cn)

				// 使用 UPSERT 操作：如果 cn+cnKey 已存在则更新，否则插入
				userHistory := models.UserMatchHistory{
					Cn:               user1Cn,
					CnKey:            user1CnKey, // 使用从用户数据中获取的 cnKey
					PoolID:           pool.ID,
					PoolName:         pool.Name,
					RecordID:         record.ID,
					MatchedPartnerCn: user2Cn,
					PartnerData:      partnerDataJSON,
					MatchedAt:        now,
				}

				log.Printf("📝 准备保存 UserMatchHistory: Cn='%s', CnKey='%s', PoolID=%d, RecordID=%d",
					userHistory.Cn, userHistory.CnKey, userHistory.PoolID, userHistory.RecordID)

				// 先尝试查找是否存在
				var existingHistory models.UserMatchHistory
				err := tx.Where("cn = ? AND cn_key = ?", user1Cn, user1CnKey).First(&existingHistory).Error
				if err == gorm.ErrRecordNotFound {
					// 不存在，创建新记录
					if err := tx.Create(&userHistory).Error; err != nil {
						log.Printf("❌ 创建用户匹配历史失败: %v", err)
						return fmt.Errorf("创建用户匹配历史失败: %v", err)
					}
					log.Printf("✅ 成功创建用户 %s 的匹配历史记录", user1Cn)
				} else if err == nil {
					// 存在，更新记录
					userHistory.ID = existingHistory.ID
					if err := tx.Save(&userHistory).Error; err != nil {
						log.Printf("❌ 更新用户匹配历史失败: %v", err)
						return fmt.Errorf("更新用户匹配历史失败: %v", err)
					}
					log.Printf("✅ 成功更新用户 %s 的匹配历史记录", user1Cn)
				} else {
					log.Printf("❌ 查询用户匹配历史失败: %v", err)
					return fmt.Errorf("查询用户匹配历史失败: %v", err)
				}
			} else {
				log.Printf("⚠️ 跳过匹配历史创建：user1Data 或 user2Data 为空")
			}
		}

		// 更新匹配池状态和最后匹配时间
		pool.Status = "matched"
		pool.LastMatchedAt = &now
		if err := tx.Save(&pool).Error; err != nil {
			return err
		}

		return nil
	})

	if err != nil {
		return nil, fmt.Errorf("保存匹配记录失败: %v", err)
	}

	// 构建返回结果
	result := &models.MatchResult{
		PoolName:   pool.Name,
		TotalUsers: len(users),
		Pairs:      make([]models.MatchPairResult, len(pairs)),
		Timestamp:  time.Now().Format("2006-01-02 15:04:05"),
	}

	for i, pair := range pairs {
		user1Name := s.getUserDisplayName(pair.ParsedUser1Data)
		result.Pairs[i] = models.MatchPairResult{
			Pair:      pair.PairNumber,
			User1:     user1Name,
			User1Data: pair.ParsedUser1Data,
		}

		if pair.ParsedUser2Data != nil {
			user2Name := s.getUserDisplayName(pair.ParsedUser2Data)
			result.Pairs[i].User2 = user2Name
			result.Pairs[i].User2Data = pair.ParsedUser2Data
		}
	}

	log.Printf("✅ 匹配完成: Pool %d, %d个用户, %d对配对", req.PoolID, len(users), len(pairs))
	return result, nil
}

// performMatching 执行随机匹配算法（每个人随机获得另一个人的信息）
func (s *PoolService) performMatching(users []models.PoolUser) []models.MatchPair {
	n := len(users)

	// 创建"错位排列"（derangement）：确保每个人都获得另一个人（不是自己）
	// 使用改进的算法，避免重复分配

	// 最多尝试100次生成有效的错位排列
	var indices []int
	for attempt := 0; attempt < 100; attempt++ {
		indices = s.generateDerangement(n)
		if indices != nil {
			break
		}
	}

	// 如果100次都失败（理论上不应该发生），使用简单的循环移位
	if indices == nil {
		log.Printf("⚠️ 随机生成错位排列失败，使用循环移位作为后备方案")
		indices = make([]int, n)
		for i := 0; i < n; i++ {
			indices[i] = (i + 1) % n
		}
	}

	// 验证结果：确保没有人匹配到自己，且没有重复
	used := make(map[int]bool)
	valid := true
	for i := 0; i < n; i++ {
		if indices[i] == i {
			log.Printf("❌ 错误：用户索引 %d 匹配到了自己！", i)
			valid = false
		}
		if used[indices[i]] {
			log.Printf("❌ 错误：用户索引 %d 被重复分配！", indices[i])
			valid = false
		}
		used[indices[i]] = true
	}

	if valid {
		log.Printf("✅ 匹配验证通过：无自我匹配，无重复分配")
		// 打印匹配关系用于调试
		matchDetails := ""
		for i := 0; i < n && i < 10; i++ { // 只打印前10个以避免日志过长
			matchDetails += fmt.Sprintf("%d→%d ", i, indices[i])
		}
		if n > 10 {
			matchDetails += "..."
		}
		log.Printf("🔗 匹配关系: %s", matchDetails)
	}

	// 创建匹配配对
	var pairs []models.MatchPair
	for i := 0; i < n; i++ {
		giver := users[i]
		receiverIdx := indices[i]
		receiver := users[receiverIdx]

		// 解析用户数据
		var giverData, receiverData map[string]interface{}
		json.Unmarshal(giver.UserData, &giverData)
		json.Unmarshal(receiver.UserData, &receiverData)

		// 创建配对记录
		// User1 是赠送者（giver），User2 是接收者（receiver）
		// User1 会看到 User2 的信息（排除 cnKey）
		pair := models.MatchPair{
			PairNumber:      i + 1,
			User1ID:         giver.ID,
			User2ID:         &receiver.ID,
			User1Data:       giver.UserData,
			User2Data:       receiver.UserData,
			ParsedUser1Data: giverData,
			ParsedUser2Data: receiverData,
		}

		pairs = append(pairs, pair)
	}

	log.Printf("🎲 使用秘密圣诞老人算法完成匹配，总用户: %d，配对数: %d", n, len(pairs))
	return pairs
}

// generateDerangement 生成一个错位排列（确保没有元素在原位置）
func (s *PoolService) generateDerangement(n int) []int {
	// 创建初始排列 [0, 1, 2, ..., n-1]
	indices := make([]int, n)
	for i := range indices {
		indices[i] = i
	}

	// 使用 Fisher-Yates 打乱算法
	indexInterfaces := make([]interface{}, n)
	for i := range indices {
		indexInterfaces[i] = i
	}

	if err := s.randomService.ShuffleSlice(indexInterfaces); err != nil {
		log.Printf("⚠️ 使用 random.org 打乱失败，使用本地随机数: %v", err)
		rand.Seed(time.Now().UnixNano())
		for i := n - 1; i > 0; i-- {
			j := rand.Intn(i + 1)
			indexInterfaces[i], indexInterfaces[j] = indexInterfaces[j], indexInterfaces[i]
		}
	}

	// 转换回索引列表
	for i, idx := range indexInterfaces {
		indices[i] = idx.(int)
	}

	// 检查是否为有效的错位排列
	// 使用贪心算法修复自我匹配
	for i := 0; i < n; i++ {
		if indices[i] == i {
			// 找到一个可以交换的位置
			// 寻找 j > i 且 indices[j] != j 且 indices[j] != i
			swapped := false
			for j := i + 1; j < n; j++ {
				// 检查交换后是否会导致新的问题
				if indices[j] != j && indices[j] != i && indices[i] != j {
					indices[i], indices[j] = indices[j], indices[i]
					swapped = true
					break
				}
			}

			// 如果没找到合适的交换位置，返回 nil 重新生成
			if !swapped {
				return nil
			}
		}
	}

	// 最终验证
	for i := 0; i < n; i++ {
		if indices[i] == i {
			return nil // 仍有自我匹配，重新生成
		}
	}

	return indices
}

// getUserDisplayName 获取用户显示名称
func (s *PoolService) getUserDisplayName(userData map[string]interface{}) string {
	// 按优先级查找显示名称
	priorities := []string{"name", "姓名", "昵称", "nickname", "username", "用户名"}

	for _, key := range priorities {
		if value, ok := userData[key]; ok {
			if str, ok := value.(string); ok && str != "" {
				return str
			}
		}
	}

	// 如果没有找到名称字段，返回第一个非空字符串值
	for _, value := range userData {
		if str, ok := value.(string); ok && str != "" {
			return str
		}
	}

	return "匿名用户"
}

// getPoolStatus 获取匹配池状态
func (s *PoolService) getPoolStatus(pool *models.MatchPool) string {
	if pool.IsExpired() {
		return "expired"
	}

	// 如果状态是matched，检查冷却时间
	if pool.Status == "matched" {
		// 如果没有lastMatchedAt记录，说明是旧数据，应该重置为active
		if pool.LastMatchedAt == nil {
			return "active"
		}

		cooldownDuration := time.Duration(pool.CooldownTime) * time.Second
		timeElapsed := time.Since(*pool.LastMatchedAt)

		// 如果冷却时间已过，应该返回active状态
		if timeElapsed >= cooldownDuration {
			return "active"
		}
	}

	return pool.Status
} // GetPoolUsers 获取匹配池用户列表
func (s *PoolService) GetPoolUsers(poolID uint) ([]models.PoolUser, error) {
	// 从数据库查询
	var users []models.PoolUser
	if err := s.db.Where("pool_id = ?", poolID).Find(&users).Error; err != nil {
		return nil, err
	}

	log.Printf("👥 从数据库获取匹配池用户: %d", poolID)

	return users, nil
}

// SearchUserByContact 根据联系方式搜索用户
func (s *PoolService) SearchUserByContact(contactInfo string) ([]models.PoolUser, error) {
	var users []models.PoolUser
	err := s.db.Where("contact_info LIKE ?", "%"+contactInfo+"%").
		Preload("ParsedUserData").
		Find(&users).Error

	return users, err
}

// RemoveUser 移除用户（基于poolId和userId）
func (s *PoolService) RemoveUser(poolID uint, userID uint) error {
	var user models.PoolUser
	if err := s.db.Where("pool_id = ? AND id = ?", poolID, userID).First(&user).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return fmt.Errorf("用户不存在或不属于该匹配池")
		}
		return fmt.Errorf("查询用户失败: %v", err)
	}

	if err := s.db.Delete(&user).Error; err != nil {
		return fmt.Errorf("删除用户失败: %v", err)
	}

	log.Printf("✅ 从匹配池 %d 移除用户成功: UserID=%d", poolID, userID)
	return nil
}

// DeletePool 删除匹配池（管理员专用）
// 会级联删除相关的 PoolFields 和 PoolUsers
func (s *PoolService) DeletePool(poolID uint) error {
	// 检查匹配池是否存在
	var pool models.MatchPool
	if err := s.db.First(&pool, poolID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return fmt.Errorf("匹配池不存在")
		}
		return fmt.Errorf("查询匹配池失败: %v", err)
	}

	// 删除匹配池（CASCADE会自动删除相关的PoolFields和PoolUsers）
	if err := s.db.Delete(&pool).Error; err != nil {
		return fmt.Errorf("删除匹配池失败: %v", err)
	}

	log.Printf("🗑️ 管理员删除匹配池: ID=%d, Name=%s", poolID, pool.Name)
	return nil
}

// generateCnKey 生成随机的CnKey
func (s *PoolService) generateCnKey() string {
	const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
	const length = 16

	rand.Seed(time.Now().UnixNano())
	result := make([]byte, length)
	for i := range result {
		result[i] = charset[rand.Intn(len(charset))]
	}

	return string(result)
}
