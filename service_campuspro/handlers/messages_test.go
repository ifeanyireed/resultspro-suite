package handlers

import "testing"

func TestIsDirectMessage(t *testing.T) {
	if !isDirectMessage("DIRECT", "", "") {
		t.Fatal("expected DIRECT group to be classified as direct message")
	}
	if !isDirectMessage("ALL_PARENTS", "user-123", "") {
		t.Fatal("expected non-empty recipient_id to be classified as direct message")
	}
	if !isDirectMessage("", "", "teacher@scholars.ng") {
		t.Fatal("expected non-empty recipient_email to be classified as direct message")
	}
	if isDirectMessage("ALL_PARENTS", "", "") {
		t.Fatal("expected ALL_PARENTS broadcast without recipient to not be direct")
	}
}

func TestMatchesMessageIdentity(t *testing.T) {
	myIDs := []string{"auth-uid-1", "staff-row-9"}
	myEmail := "Grace.Teacher@Scholars.ng"

	if !matchesMessageIdentity("auth-uid-1", "", myIDs, myEmail) {
		t.Fatal("expected match on auth user id")
	}
	if !matchesMessageIdentity("staff-row-9", "", myIDs, myEmail) {
		t.Fatal("expected match on campus_staff id")
	}
	if !matchesMessageIdentity("other-id", "grace.teacher@scholars.ng", myIDs, myEmail) {
		t.Fatal("expected case-insensitive match on email")
	}
	if matchesMessageIdentity("parent-b", "parentb@scholars.ng", myIDs, myEmail) {
		t.Fatal("did not expect match for unrelated identity")
	}
	if matchesMessageIdentity("", "", myIDs, myEmail) {
		t.Fatal("did not expect match when target id and email are empty")
	}
}

func TestShouldIncludeMessageForCaller(t *testing.T) {
	// Parent A must never see Parent B <-> Teacher X direct messages
	if shouldIncludeMessageForCaller("direct", true, false, false, true, true) {
		t.Fatal("expected unrelated caller to be denied direct message")
	}
	if shouldIncludeMessageForCaller("", true, false, false, false, false) {
		t.Fatal("expected default scope to exclude third-party direct messages")
	}

	// Teacher X sees DMs where Teacher X is recipient
	if !shouldIncludeMessageForCaller("direct", true, false, true, true, true) {
		t.Fatal("expected recipient to see direct message")
	}

	// scope=direct excludes broadcasts
	if shouldIncludeMessageForCaller("direct", false, false, false, false, false) {
		t.Fatal("expected scope=direct to exclude broadcasts")
	}

	// scope=broadcast excludes direct messages
	if shouldIncludeMessageForCaller("broadcast", true, true, false, false, false) {
		t.Fatal("expected scope=broadcast to exclude direct messages")
	}
	if !shouldIncludeMessageForCaller("broadcast", false, false, false, false, false) {
		t.Fatal("expected scope=broadcast to include broadcasts")
	}

	// peer filter isolates 1-to-1 pair
	if shouldIncludeMessageForCaller("direct", true, true, false, false, true) {
		t.Fatal("expected peer filter to exclude conversations with other peers")
	}
}

func TestValidateMessageAttachment(t *testing.T) {
	typ, u, err := validateMessageAttachment("image", "https://res.cloudinary.com/demo/photo.jpg")
	if err != nil || typ != "image" || u == "" {
		t.Fatalf("expected valid image attachment, got typ=%s err=%v", typ, err)
	}
	typ, _, err = validateMessageAttachment("pdf", "https://res.cloudinary.com/demo/circular.pdf")
	if err != nil || typ != "pdf" {
		t.Fatalf("expected valid pdf attachment, got typ=%s err=%v", typ, err)
	}
	if _, _, err := validateMessageAttachment("video", "https://res.cloudinary.com/demo/clip.mp4"); err == nil {
		t.Fatal("expected video attachment to be rejected")
	}
	if _, _, err := validateMessageAttachment("audio", "https://res.cloudinary.com/demo/voice.mp3"); err == nil {
		t.Fatal("expected audio attachment to be rejected")
	}
	if _, _, err := validateMessageAttachment("image", "javascript:alert(1)"); err == nil {
		t.Fatal("expected javascript URL to be rejected")
	}
}
