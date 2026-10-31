package services

import "golang.org/x/crypto/bcrypt"

func HashPassword(OriginalPassword string) (string, error) {

	bytes, err := bcrypt.GenerateFromPassword([]byte(OriginalPassword), bcrypt.DefaultCost)
	if err != nil {
		return "", nil
	}

	return string(bytes), nil
}
