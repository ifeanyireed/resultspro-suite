package handlers

import (
	"context"
	"testing"

	"service_campuspro.resultspro.ng/db"
)

func TestCampusPushAudienceAndGroupMapping(t *testing.T) {
	if roles := rolesForNoticeAudience("PARENTS"); len(roles) == 0 || roles[0] != "parent" {
		t.Fatalf("expected parent role for PARENTS audience, got %v", roles)
	}
	if roles := rolesForNoticeAudience("ALL"); len(roles) < 5 {
		t.Fatalf("expected broad role list for ALL audience, got %v", roles)
	}
	if roles := rolesForMessageGroup("ALL_PARENTS"); len(roles) != 1 || roles[0] != "parent" {
		t.Fatalf("expected [parent] for ALL_PARENTS, got %v", roles)
	}
	if roles := rolesForMessageGroup("STAFF"); len(roles) < 3 {
		t.Fatalf("expected staff roles for STAFF group, got %v", roles)
	}
}

func TestBusApproachingAlertDeduplicationAndTruncate(t *testing.T) {
	db.InitRedis()
	ctx := context.Background()

	// Far away -> should not fire
	if shouldDispatchBusApproachingAlert(ctx, "tenant-bus-1", "trip-far", 4.5, 14) {
		t.Fatal("did not expect bus approaching alert when far away")
	}

	// Within threshold -> fires once, deduplicates second time, isolated across tenants
	if !shouldDispatchBusApproachingAlert(ctx, "tenant-bus-1", "trip-near", 1.0, 4) {
		t.Fatal("expected first bus approaching alert to fire")
	}
	if shouldDispatchBusApproachingAlert(ctx, "tenant-bus-1", "trip-near", 0.5, 2) {
		t.Fatal("expected duplicate bus approaching alert for same trip to be suppressed")
	}
	if !shouldDispatchBusApproachingAlert(ctx, "tenant-bus-2", "trip-near", 0.5, 2) {
		t.Fatal("expected separate tenant to receive its own alert")
	}

	if got := truncatePushBody("Hello world", 8); got != "Hello..." {
		t.Fatalf("unexpected truncated body: %q", got)
	}
}
