package utils

import (
	"fmt"
	"strings"
)

// NormalizePhoneNumber converts Nigerian and international phone inputs into
// Termii's expected international MSISDN format without leading '+' (e.g. 2348031234567).
func NormalizePhoneNumber(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", fmt.Errorf("phone number is required")
	}

	var digitsBuilder strings.Builder
	for _, r := range trimmed {
		if r >= '0' && r <= '9' {
			digitsBuilder.WriteRune(r)
		}
	}
	digits := digitsBuilder.String()

	if digits == "" {
		return "", fmt.Errorf("phone number must contain digits")
	}

	// Handle international 00 prefix (e.g. 00234...)
	if strings.HasPrefix(digits, "00") && len(digits) > 4 {
		digits = digits[2:]
	}

	// Handle Nigerian local format: 08031234567 -> 2348031234567
	if strings.HasPrefix(digits, "0") && len(digits) == 11 {
		digits = "234" + digits[1:]
	} else if strings.HasPrefix(digits, "2340") && len(digits) == 14 {
		// Handle common typo: +23408031234567 -> 2348031234567
		digits = "234" + digits[4:]
	} else if len(digits) == 10 && (digits[0] == '7' || digits[0] == '8' || digits[0] == '9') {
		// Handle 10-digit Nigerian subscriber number without leading 0
		digits = "234" + digits
	}

	if len(digits) < 10 || len(digits) > 15 {
		return "", fmt.Errorf("invalid phone number length")
	}

	return digits, nil
}
