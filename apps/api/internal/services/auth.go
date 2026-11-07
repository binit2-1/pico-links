package services

import (
	"net/http"

	"github.com/binit2-1/pico-links/apps/api/internal/config"
	"golang.org/x/crypto/bcrypt"
)

func HashPassword(OriginalPassword string) (string, error) {

	bytes, err := bcrypt.GenerateFromPassword([]byte(OriginalPassword), bcrypt.DefaultCost)
	if err != nil {
		return "", nil
	}

	return string(bytes), nil
}

func VerifyPassword(hashedPassword, password string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(password))
	if err != nil {
		return false
	}
	return true
}

func SetAuthCookie(w http.ResponseWriter, accessToken, refreshToken string, accessMaxAge, refreshMaxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name:     "access_token",
		Value:    accessToken,
		Path:     "/",
		HttpOnly: true,
		Secure:   config.MustLoad().Env == "production",
		SameSite: http.SameSiteLaxMode,
		MaxAge:   accessMaxAge,
	})

	http.SetCookie(w, &http.Cookie{
		Name:     "refresh_token",
		Value:    refreshToken,
		Path:     "/",
		HttpOnly: true,
		Secure:   config.MustLoad().Env == "production",
		SameSite: http.SameSiteLaxMode,
		MaxAge:   refreshMaxAge,
	})
}

func SetGuestCookie(w http.ResponseWriter, guestToken string, guestTokenMaxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name:     "guest_token",
		Value:    guestToken,
		Path:     "/",
		HttpOnly: true,
		Secure:   config.MustLoad().Env == "production",
		SameSite: http.SameSiteLaxMode,
		MaxAge:   guestTokenMaxAge,
	})
}

func ClearGuestCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     "guest_token",
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   config.MustLoad().Env == "production",
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
	})
}
