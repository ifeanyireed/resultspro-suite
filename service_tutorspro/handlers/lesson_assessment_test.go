package handlers

import (
	"testing"
)

func TestComputeStudentRubricScore(t *testing.T) {
	score, level := ComputeStudentRubricScore(4, 4, 4, 4, 4)
	if score != 100 || level != "Excellent mastery" {
		t.Fatalf("expected 100 / Excellent mastery, got %v / %s", score, level)
	}

	// U=3(90), A=3(75), E=4(60), I=2(30), P=3(45) -> 300/4 = 75.0
	score, level = ComputeStudentRubricScore(3, 3, 4, 2, 3)
	if score != 75 || level != "Good progress" {
		t.Fatalf("expected 75 / Good progress, got %v / %s", score, level)
	}

	score, level = ComputeStudentRubricScore(1, 1, 2, 1, 1)
	if score >= 60 || level != "Needs additional support" {
		t.Fatalf("expected <60 / Needs additional support, got %v / %s", score, level)
	}
}

func TestComputeTutorQualityScore(t *testing.T) {
	q := ComputeTutorQualityScore(4, 4, 4, 4, 4, 4)
	if q != 100 {
		t.Fatalf("expected 100, got %v", q)
	}
}

func TestDetectLQAFlags(t *testing.T) {
	flags := DetectLQAFlags(2, 4, 60, 40, nil, "")
	if len(flags) != 4 {
		t.Fatalf("expected 4 LQA flags, got %d: %v", len(flags), flags)
	}
}
