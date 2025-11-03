package main

import (
	"christmas-link-backend/controllers"
	"christmas-link-backend/database"
	"christmas-link-backend/middleware"
	"christmas-link-backend/services"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	// 明确指定.env文件路径
	if err := godotenv.Load(".env"); err != nil {
		log.Println("⚠️ 未找到 .env 文件，将使用系统环境变量")
		log.Printf("⚠️ 错误详情: %v", err)
	} else {
		log.Println("✅ 已加载 .env 配置")
	}

	// 验证环境变量加载（仅显示用户名长度以保护隐私）
	adminUsername := os.Getenv("ADMIN_USERNAME")
	adminPassword := os.Getenv("ADMIN_PASSWORD")
	jwtSecret := os.Getenv("JWT_SECRET")
	log.Printf("🔧 环境变量状态: ADMIN_USERNAME='%s' (长度:%d), ADMIN_PASSWORD长度:%d, JWT_SECRET长度:%d",
		adminUsername, len(adminUsername), len(adminPassword), len(jwtSecret))

	if adminUsername == "" || adminPassword == "" {
		log.Println("❌ 致命错误: 管理员凭证未配置，请检查 .env 文件")
	}

	// 初始化数据库
	database.InitDatabase()
	defer database.CloseDatabase()

	// 创建Gin路由器
	r := gin.Default()

	// 添加CORS中间件
	r.Use(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	})

	// 创建控制器实例
	authService := services.NewAuthService()
	poolController := controllers.NewPoolController(database.GetDB())
	historyController := controllers.NewHistoryController(database.GetDB())
	userController := controllers.NewUserController(database.GetDB())
	adminController := controllers.NewAdminController(database.GetDB(), authService)

	// 基础健康检查端点
	r.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"message": "Christmas Link Backend API",
			"status":  "running",
			"version": "2.0.0",
			"tech":    "Golang + Gin + SQLite",
			"features": []string{
				"匹配池管理",
				"随机匹配算法",
				"历史记录查询",
				"数据持久化",
			},
		})
	})

	// API路由组
	api := r.Group("/api")
	{
		// 公开路由（普通用户）
		api.POST("/pools/join", poolController.JoinPool)
		api.POST("/history", historyController.GetHistory)                      // 获取用户的历史记录列表
		api.POST("/history/:id/details", historyController.GetUserMatchDetails) // 获取单个匹配的详细信息（过滤敏感字段）
		api.GET("/stats", historyController.GetStatistics)

		// 管理员路由
		admin := api.Group("/admin")
		admin.POST("/login", adminController.AdminLogin)

		adminProtected := admin.Use(middleware.AuthMiddleware())
		{
			adminProtected.POST("/pools", poolController.CreatePool)
			adminProtected.GET("/pools", poolController.GetPools)
			adminProtected.GET("/pools/:id", poolController.GetPoolByID)
			adminProtected.DELETE("/pools/:id", poolController.DeletePool)                   // 删除匹配池
			adminProtected.DELETE("/pools/:id/users/:userId", poolController.RemovePoolUser) // 从匹配池移除用户
			adminProtected.POST("/match", poolController.StartMatch)
			adminProtected.GET("/history", adminController.GetAdminHistory)            // 管理员查看完整历史记录
			adminProtected.GET("/history/:id", historyController.GetHistoryByID)       // 管理员查看单个记录详情（完整信息）
			adminProtected.DELETE("/history/:id", adminController.DeleteHistoryRecord) // 删除历史记录
			adminProtected.POST("/users/search", userController.SearchUsers)
		}
	}

	// 优雅关闭处理
	go func() {
		// 监听系统信号
		quit := make(chan os.Signal, 1)
		signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
		<-quit

		log.Println("🛑 正在关闭服务器...")
		database.CloseDatabase()
		os.Exit(0)
	}()

	// 启动服务器
	port := "0.0.0.0:7776" // 明确绑定 IPv4 地址，与前端API配置保持一致
	log.Printf("🎄 Christmas Link Backend starting on http://127.0.0.1:7776")
	log.Println("📋 Available endpoints:")
	log.Println("   【公开路由 - 普通用户】")
	log.Println("   GET  /                         - Health check")
	log.Println("   POST /api/pools/join           - Join pool")
	log.Println("   POST /api/history              - Get user history (requires cn+cnKey)")
	log.Println("   POST /api/history/:id/details  - Get match details (filtered, requires cn+cnKey)")
	log.Println("   GET  /api/stats                - Get statistics")
	log.Println("")
	log.Println("   【管理员路由 - 需要JWT Token】")
	log.Println("   POST   /api/admin/login                    - Admin login")
	log.Println("   POST   /api/admin/pools                    - Create pool")
	log.Println("   GET    /api/admin/pools                    - Get all pools")
	log.Println("   GET    /api/admin/pools/:id                - Get pool by ID")
	log.Println("   DELETE /api/admin/pools/:id                - Delete pool")
	log.Println("   DELETE /api/admin/pools/:poolId/users/:userId - Remove user from pool")
	log.Println("   POST   /api/admin/match                    - Start match")
	log.Println("   GET    /api/admin/history                  - Get full history (admin only)")
	log.Println("   GET    /api/admin/history/:id              - Get history by ID (complete data)")
	log.Println("   DELETE /api/admin/history/:id              - Delete history record")
	log.Println("   POST   /api/admin/users/search             - Search users")
	log.Println("💡 Redis缓存已启用，提供更快的响应速度")

	if err := r.Run(port); err != nil {
		log.Fatal("Failed to start server:", err)
	}
}
