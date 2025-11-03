package services

import (
	"crypto/subtle"
	"errors"
	"log"
	"os"
	"strings"
	"time"

	"github.com/dgrijalva/jwt-go"
)

type AuthService struct{}

func NewAuthService() *AuthService {
	return &AuthService{}
}

func (s *AuthService) LoginAdmin(username, password string) (string, error) {
	configuredUsername := strings.TrimSpace(os.Getenv("ADMIN_USERNAME"))
	configuredPassword := strings.TrimSpace(os.Getenv("ADMIN_PASSWORD"))
	inputUsername := strings.TrimSpace(username)
	inputPassword := strings.TrimSpace(password)

	if configuredUsername == "" || configuredPassword == "" {
		log.Println("⚠️ 管理员凭证未配置")
		return "", errors.New("admin credentials are not configured")
	}

	log.Printf("🔐 管理员登录尝试: 输入用户=%q 配置用户=%q", inputUsername, configuredUsername)

	if subtle.ConstantTimeCompare([]byte(inputUsername), []byte(configuredUsername)) != 1 ||
		subtle.ConstantTimeCompare([]byte(inputPassword), []byte(configuredPassword)) != 1 {
		log.Println("❌ 管理员登录失败: 凭证不匹配")
		return "", errors.New("invalid credentials")
	}

	log.Println("✅ 管理员登录验证通过")
	return s.generateJWT(configuredUsername)
}

func (s *AuthService) generateJWT(adminUsername string) (string, error) {
	claims := jwt.MapClaims{
		"admin_username": adminUsername,
		"exp":            time.Now().Add(72 * time.Hour).Unix(),
		"iat":            time.Now().Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		return "", errors.New("jwt secret is not configured")
	}

	return token.SignedString([]byte(secret))
}
