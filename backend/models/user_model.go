package models

// AdminAuthRequest for admin login
type AdminAuthRequest struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

// RemoveUserRequest for removing a user from a pool
type RemoveUserRequest struct {
	Cn    string `json:"cn" binding:"required"`
	CnKey string `json:"cnKey" binding:"required"`
}

// HistoryRequest for user history
type HistoryRequest struct {
	Cn    string `json:"cn" binding:"required"`
	CnKey string `json:"cnKey" binding:"required"`
}
