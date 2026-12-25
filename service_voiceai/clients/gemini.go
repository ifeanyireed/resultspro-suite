package clients

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"service_voiceai.resultspro.ng/config"
)

type GeminiContent struct {
	Role  string       `json:"role,omitempty"`
	Parts []GeminiPart `json:"parts"`
}

type GeminiPart struct {
	Text string `json:"text"`
}

type GeminiTurn struct {
	Speaker string
	Text    string
}

var geminiHTTP = &http.Client{Timeout: 12 * time.Second}

func detectLLMProvider(apiKey, model string) (kind, baseURL, resolvedModel string) {
	k := strings.TrimSpace(apiKey)
	m := strings.TrimSpace(model)
	switch {
	case strings.HasPrefix(k, "gsk_"):
		if m == "" || strings.HasPrefix(m, "gemini-") {
			m = "llama-3.3-70b-versatile"
		}
		return "openai_compat", "https://api.groq.com/openai/v1/chat/completions", m
	case strings.HasPrefix(k, "sk-or-"):
		if m == "" || !strings.Contains(m, "/") {
			m = "meta-llama/llama-3.3-70b-instruct:free"
		}
		return "openai_compat", "https://openrouter.ai/api/v1/chat/completions", m
	case strings.HasPrefix(k, "sk-"):
		if m == "" || strings.HasPrefix(m, "gemini-") {
			m = "gpt-4o-mini"
		}
		return "openai_compat", "https://api.openai.com/v1/chat/completions", m
	case strings.HasPrefix(k, "AQ."):
		if m == "" || !strings.HasPrefix(m, "gemini-") {
			m = "gemini-2.5-flash"
		}
		return "vertex", "", m
	default:
		if m == "" || !strings.HasPrefix(m, "gemini-") {
			m = "gemini-2.5-flash"
		}
		return "gemini", "", m
	}
}

// GenerateVoiceTurn calls Vertex AI Express (AQ.), Google AI Studio (AIza), or OpenAI-compatible providers (Groq/OpenRouter/OpenAI),
// returning ("", false) when unconfigured or on error so callers fall back deterministically.
func GenerateVoiceTurn(ctx context.Context, systemPrompt string, history []GeminiTurn, userInput string) (string, bool) {
	apiKey := strings.TrimSpace(config.GeminiAPIKey)
	if apiKey == "" {
		apiKey = strings.TrimSpace(config.OpenAIAPIKey)
	}
	if apiKey == "" {
		return "", false
	}

	kind, compatURL, model := detectLLMProvider(apiKey, config.GeminiModel)
	if kind == "openai_compat" {
		return callOpenAICompatTurn(ctx, compatURL, apiKey, model, systemPrompt, history, userInput)
	}

	contents := make([]GeminiContent, 0, len(history)+1)
	for _, t := range history {
		role := "user"
		if strings.EqualFold(t.Speaker, "AI") || strings.EqualFold(t.Speaker, "ASSISTANT") {
			role = "model"
		}
		if strings.TrimSpace(t.Text) == "" {
			continue
		}
		contents = append(contents, GeminiContent{
			Role:  role,
			Parts: []GeminiPart{{Text: t.Text}},
		})
	}
	contents = append(contents, GeminiContent{
		Role:  "user",
		Parts: []GeminiPart{{Text: userInput}},
	})

	reqBody := map[string]interface{}{
		"systemInstruction": GeminiContent{
			Parts: []GeminiPart{{Text: systemPrompt}},
		},
		"contents": contents,
		"generationConfig": map[string]interface{}{
			"temperature":     0.5,
			"maxOutputTokens": 180,
		},
	}

	b, err := json.Marshal(reqBody)
	if err != nil {
		return "", false
	}

	var endpoint string
	isOAuth := strings.HasPrefix(apiKey, "ya29.")
	if kind == "vertex" {
		endpoint = fmt.Sprintf("https://aiplatform.googleapis.com/v1/publishers/google/models/%s:generateContent?key=%s", model, apiKey)
	} else if isOAuth {
		endpoint = fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent", model)
	} else {
		endpoint = fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s", model, apiKey)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(b))
	if err != nil {
		return "", false
	}
	req.Header.Set("Content-Type", "application/json")
	if isOAuth {
		req.Header.Set("Authorization", "Bearer "+apiKey)
	}

	resp, err := geminiHTTP.Do(req)
	if err != nil {
		return "", false
	}
	defer resp.Body.Close()

	respBytes, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		return "", false
	}

	var parsed struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil || len(parsed.Candidates) == 0 || len(parsed.Candidates[0].Content.Parts) == 0 {
		return "", false
	}
	reply := strings.TrimSpace(parsed.Candidates[0].Content.Parts[0].Text)
	if reply == "" {
		return "", false
	}
	return reply, true
}

func callOpenAICompatTurn(ctx context.Context, endpoint, apiKey, model, systemPrompt string, history []GeminiTurn, userInput string) (string, bool) {
	messages := []map[string]string{{"role": "system", "content": systemPrompt}}
	for _, t := range history {
		role := "user"
		if strings.EqualFold(t.Speaker, "AI") || strings.EqualFold(t.Speaker, "ASSISTANT") {
			role = "assistant"
		}
		if strings.TrimSpace(t.Text) != "" {
			messages = append(messages, map[string]string{"role": role, "content": t.Text})
		}
	}
	messages = append(messages, map[string]string{"role": "user", "content": userInput})

	b, err := json.Marshal(map[string]interface{}{
		"model":       model,
		"messages":    messages,
		"temperature": 0.5,
		"max_tokens":  180,
	})
	if err != nil {
		return "", false
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(b))
	if err != nil {
		return "", false
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+apiKey)

	resp, err := geminiHTTP.Do(req)
	if err != nil {
		return "", false
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", false
	}
	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil || len(parsed.Choices) == 0 {
		return "", false
	}
	reply := strings.TrimSpace(parsed.Choices[0].Message.Content)
	return reply, reply != ""
}

type CallOutcomeExtraction struct {
	Outcome        string   `json:"outcome"`
	Summary        string   `json:"summary"`
	MasteryDelta   int      `json:"mastery_delta"`
	Misconceptions []string `json:"misconceptions"`
}

// ExtractCallOutcome analyzes a completed transcript via the active LLM when configured.
func ExtractCallOutcome(ctx context.Context, channel string, history []GeminiTurn) (*CallOutcomeExtraction, bool) {
	if (strings.TrimSpace(config.GeminiAPIKey) == "" && strings.TrimSpace(config.OpenAIAPIKey) == "") || len(history) == 0 {
		return nil, false
	}
	var sb strings.Builder
	for _, t := range history {
		sb.WriteString(t.Speaker)
		sb.WriteString(": ")
		sb.WriteString(t.Text)
		sb.WriteString("\n")
	}

	prompt := fmt.Sprintf(`Analyze this %s voice transcript and return strict JSON with keys:
{"outcome":"COMPLETED|TOUR_BOOKED|PROMISE_TO_PAY|ESCALATED","summary":"1 sentence summary","mastery_delta":2,"misconceptions":[]}`, channel)

	raw, ok := GenerateVoiceTurn(ctx, prompt, nil, sb.String())
	if !ok {
		return nil, false
	}
	raw = strings.TrimSpace(strings.TrimSuffix(strings.TrimPrefix(raw, "```json"), "```"))
	var out CallOutcomeExtraction
	if err := json.Unmarshal([]byte(raw), &out); err != nil || out.Summary == "" {
		return nil, false
	}
	return &out, true
}
