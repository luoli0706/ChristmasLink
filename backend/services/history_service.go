package services

import (
	"christmas-link-backend/models"
	"encoding/json"
	"fmt"
	"log"
	"time"

	"gorm.io/gorm"
)

// HistoryService 历史记录服务
type HistoryService struct {
	db *gorm.DB
}

// NewHistoryService 创建历史记录服务实例
func NewHistoryService(db *gorm.DB) *HistoryService {
	return &HistoryService{
		db: db,
	}
}

// GetHistory 获取匹配历史记录列表
func (s *HistoryService) GetHistory() ([]models.HistoryRecord, error) {
	// 从数据库查询
	var records []models.MatchRecord
	if err := s.db.Order("matched_at DESC").Find(&records).Error; err != nil {
		return nil, err
	}

	// 转换为响应格式
	history := make([]models.HistoryRecord, len(records))
	for i, record := range records {
		history[i] = models.HistoryRecord{
			ID:          record.ID,
			PoolName:    record.PoolName,
			MatchDate:   record.MatchedAt.Format("2006-01-02 15:04:05"),
			TotalUsers:  record.TotalUsers,
			PairsCount:  record.PairsCount,
			HasLoneUser: record.HasLoneUser,
			Status:      record.Status,
		}
	}

	log.Printf("📚 从数据库获取历史记录列表，共 %d 条记录", len(history))

	return history, nil
}

// GetHistoryByID 根据ID获取历史记录详情
func (s *HistoryService) GetHistoryByID(id uint) (*models.MatchResult, error) {
	// 从数据库查询
	var record models.MatchRecord
	if err := s.db.Preload("Pairs").First(&record, id).Error; err != nil {
		return nil, err
	}

	// 构建返回结果
	result := models.MatchResult{
		PoolName:   record.PoolName,
		TotalUsers: record.TotalUsers,
		Pairs:      make([]models.MatchPairResult, len(record.Pairs)),
		Timestamp:  record.MatchedAt.Format("2006-01-02 15:04:05"),
	}

	for i, pair := range record.Pairs {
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

	log.Printf("📚 从数据库获取历史记录详情: %d", id)

	return &result, nil
}

// getUserDisplayName 获取用户显示名称
func (s *HistoryService) getUserDisplayName(userData map[string]interface{}) string {
	// 按优先级查找显示名称
	priorities := []string{"name", "姓名", "昵称", "nickname", "username", "用户名", "cn"}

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

// VerifyAdminPassword 验证管理员密码
func (s *HistoryService) VerifyAdminPassword(password string) bool {
	// 预设密码：QiShiJi7776
	expectedPassword := "QiShiJi7776"
	return password == expectedPassword
}

// GetHistoryByIDForAdmin 管理员获取历史记录详情（显示完整信息）
func (s *HistoryService) GetHistoryByIDForAdmin(id uint) (*models.MatchResult, error) {
	// 直接调用原有方法，返回完整信息
	return s.GetHistoryByID(id)
}

// GetHistoryByIDAnonymous 匿名获取历史记录详情（隐藏敏感信息）
func (s *HistoryService) GetHistoryByIDAnonymous(id uint, userIdentifier string) (*models.MatchResult, error) {
	// 获取完整结果
	fullResult, err := s.GetHistoryByID(id)
	if err != nil {
		return nil, err
	}

	// 创建匿名版本
	anonymousResult := &models.MatchResult{
		PoolName:   fullResult.PoolName,
		TotalUsers: fullResult.TotalUsers,
		Pairs:      make([]models.MatchPairResult, 0),
		Timestamp:  fullResult.Timestamp,
	}

	// 只返回与指定用户相关的配对信息，且隐藏对方信息
	for _, pair := range fullResult.Pairs {
		if pair.User1 == userIdentifier {
			// 用户是第一个用户
			anonymousPair := models.MatchPairResult{
				Pair:      pair.Pair,
				User1:     pair.User1,
				User1Data: pair.User1Data,
			}
			if pair.User2 != "" {
				anonymousPair.User2 = "您的匹配对象"
				anonymousPair.User2Data = map[string]interface{}{
					"status": "已匹配",
				}
			}
			anonymousResult.Pairs = append(anonymousResult.Pairs, anonymousPair)
		} else if pair.User2 == userIdentifier {
			// 用户是第二个用户
			anonymousPair := models.MatchPairResult{
				Pair:  pair.Pair,
				User1: "您的匹配对象",
				User1Data: map[string]interface{}{
					"status": "已匹配",
				},
				User2:     pair.User2,
				User2Data: pair.User2Data,
			}
			anonymousResult.Pairs = append(anonymousResult.Pairs, anonymousPair)
		}
	}

	return anonymousResult, nil
}

// GetStatistics 获取统计信息
func (s *HistoryService) GetStatistics() (map[string]interface{}, error) {
	// 从数据库查询统计信息
	var totalPools int64
	var totalUsers int64
	var totalMatches int64
	var totalPairs int64

	s.db.Model(&models.MatchPool{}).Count(&totalPools)
	s.db.Model(&models.PoolUser{}).Count(&totalUsers)
	s.db.Model(&models.MatchRecord{}).Count(&totalMatches)
	s.db.Model(&models.MatchPair{}).Count(&totalPairs)

	stats := map[string]interface{}{
		"totalPools":   totalPools,
		"totalUsers":   totalUsers,
		"totalMatches": totalMatches,
		"totalPairs":   totalPairs,
		"updatedAt":    time.Now().Format("2006-01-02 15:04:05"),
	}

	log.Println("📊 从数据库获取统计信息")

	return stats, nil
}

// GetFullHistory 获取完整的历史记录（管理员专用，包含所有用户信息）
func (s *HistoryService) GetFullHistory() ([]models.HistoryRecord, error) {
	// 从数据库查询，不使用缓存（确保实时性）
	var records []models.MatchRecord
	if err := s.db.Order("matched_at DESC").Find(&records).Error; err != nil {
		return nil, err
	}

	// 转换为响应格式，包含完整用户信息
	history := make([]models.HistoryRecord, len(records))
	for i, record := range records {
		history[i] = models.HistoryRecord{
			ID:          record.ID,
			PoolName:    record.PoolName,
			MatchDate:   record.MatchedAt.Format("2006-01-02 15:04:05"),
			TotalUsers:  record.TotalUsers,
			PairsCount:  record.PairsCount,
			HasLoneUser: record.HasLoneUser,
		}
	}

	log.Printf("📚 获取完整历史记录 %d 条（管理员）", len(history))
	return history, nil
}

// GetHistoryByUser gets history for a specific user by CN and CN_Key
// 使用 cn + cnKey 作为联合查询条件
func (s *HistoryService) GetHistoryByUser(cn, cnKey string) ([]models.HistoryRecord, error) {
	// 从 UserMatchHistory 表中查询该用户的最新匹配历史
	var userHistory models.UserMatchHistory
	err := s.db.Where("cn = ? AND cn_key = ?", cn, cnKey).
		Order("matched_at DESC").
		First(&userHistory).Error

	if err == gorm.ErrRecordNotFound {
		log.Printf("📜 用户 %s (cnKey: %s) 没有匹配历史", cn, cnKey)
		return []models.HistoryRecord{}, nil // 返回空数组而不是错误
	}

	if err != nil {
		return nil, fmt.Errorf("查询用户匹配历史失败: %v", err)
	}

	// 构建历史记录响应
	// 查询完整的匹配记录以获取更多信息
	var record models.MatchRecord
	if err := s.db.First(&record, userHistory.RecordID).Error; err != nil {
		log.Printf("⚠️ 查询匹配记录 %d 失败: %v", userHistory.RecordID, err)
		// 即使查询失败，也返回基本信息
		return []models.HistoryRecord{
			{
				ID:         userHistory.RecordID,
				PoolName:   userHistory.PoolName,
				MatchDate:  userHistory.MatchedAt.Format("2006-01-02 15:04:05"),
				TotalUsers: 0,
				PairsCount: 0,
				Status:     "completed",
			},
		}, nil
	}

	historyRecord := models.HistoryRecord{
		ID:          record.ID,
		PoolName:    record.PoolName,
		MatchDate:   record.MatchedAt.Format("2006-01-02 15:04:05"),
		TotalUsers:  record.TotalUsers,
		PairsCount:  record.PairsCount,
		HasLoneUser: record.HasLoneUser,
		Status:      record.Status,
	}

	log.Printf("📜 用户 %s 的匹配历史：1 条（最新记录）", cn)
	return []models.HistoryRecord{historyRecord}, nil
}

// GetUserMatchDetails gets detailed match information for a specific user
// Returns only the user's match partner info with sensitive fields filtered
// 使用 cn + cnKey 联合查询 UserMatchHistory 表
func (s *HistoryService) GetUserMatchDetails(recordID uint, cn, cnKey string) (*models.MatchResult, error) {
	// 从 UserMatchHistory 表中查询用户的匹配信息
	var userHistory models.UserMatchHistory
	err := s.db.Where("cn = ? AND cn_key = ? AND record_id = ?", cn, cnKey, recordID).
		First(&userHistory).Error

	if err == gorm.ErrRecordNotFound {
		return nil, fmt.Errorf("未找到该用户的匹配记录")
	}

	if err != nil {
		return nil, fmt.Errorf("查询用户匹配历史失败: %v", err)
	}

	// 解析匹配对象的数据
	var partnerData map[string]interface{}
	if err := json.Unmarshal(userHistory.PartnerData, &partnerData); err != nil {
		return nil, fmt.Errorf("解析匹配对象数据失败: %v", err)
	}

	// 构建当前用户的数据（从 MatchPair 中获取）
	var record models.MatchRecord
	if err := s.db.First(&record, recordID).Error; err != nil {
		return nil, fmt.Errorf("匹配记录不存在")
	}

	// 查找包含当前用户的 pair
	var pairs []models.MatchPair
	if err := s.db.Where("record_id = ?", recordID).Find(&pairs).Error; err != nil {
		return nil, err
	}

	var currentUserData map[string]interface{}
	for _, pair := range pairs {
		var user1Data map[string]interface{}
		json.Unmarshal(pair.User1Data, &user1Data)
		if user1Data["cn"] == cn {
			currentUserData = user1Data
			break
		}
	}

	if currentUserData == nil {
		return nil, fmt.Errorf("未找到用户数据")
	}

	// 构建返回结果
	userMatchPair := models.MatchPairResult{
		Pair:      1,
		User1:     cn,
		User2:     userHistory.MatchedPartnerCn,
		User1Data: currentUserData,
		User2Data: partnerData, // 已经过滤了敏感字段
	}

	result := &models.MatchResult{
		PoolName:   record.PoolName,
		TotalUsers: record.TotalUsers,
		Pairs:      []models.MatchPairResult{userMatchPair},
		Timestamp:  record.MatchedAt.Format("2006-01-02 15:04:05"),
	}

	log.Printf("🔍 用户 %s 查看匹配记录 #%d", cn, recordID)
	return result, nil
}

// filterSensitiveFields removes sensitive information from user data
func (s *HistoryService) filterSensitiveFields(data map[string]interface{}) map[string]interface{} {
	filtered := make(map[string]interface{})
	for key, value := range data {
		// Exclude cn and cnKey from普通用户 view
		if key != "cn" && key != "cnKey" {
			filtered[key] = value
		}
	}
	return filtered
}

// DeleteHistoryRecord 删除历史记录（管理员专用）
// 会级联删除相关的 MatchPairs 和 UserMatchHistory
func (s *HistoryService) DeleteHistoryRecord(recordID uint) error {
	// 检查记录是否存在
	var record models.MatchRecord
	if err := s.db.First(&record, recordID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return fmt.Errorf("历史记录不存在")
		}
		return fmt.Errorf("查询历史记录失败: %v", err)
	}

	// 开始事务
	tx := s.db.Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	// 1. 删除相关的 UserMatchHistory 记录
	if err := tx.Where("record_id = ?", recordID).Delete(&models.UserMatchHistory{}).Error; err != nil {
		tx.Rollback()
		return fmt.Errorf("删除用户匹配历史失败: %v", err)
	}
	log.Printf("🗑️ 删除 UserMatchHistory 记录: RecordID=%d", recordID)

	// 2. 删除 MatchRecord（CASCADE会自动删除相关的MatchPairs）
	if err := tx.Delete(&record).Error; err != nil {
		tx.Rollback()
		return fmt.Errorf("删除历史记录失败: %v", err)
	}

	// 提交事务
	if err := tx.Commit().Error; err != nil {
		return fmt.Errorf("提交事务失败: %v", err)
	}

	log.Printf("🗑️ 管理员删除历史记录: ID=%d, PoolName=%s", recordID, record.PoolName)
	return nil
}
