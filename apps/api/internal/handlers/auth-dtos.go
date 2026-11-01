package handlers

type CreateRegisterRequest struct {
	Username string `json:"username"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

type CreateRegisterResponse struct {
	Username string `json:"username"`
	Email    string `json:"email"`
}

type CreateLoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type CreateLoginResponse struct {
	Username string `json:"username"`
	Email    string `json:"email"`
}

type GetMeResponse struct {
	ID       string `json:"id"`
	Username string `json:"username"`
	Email    string `json:"email"`
}
