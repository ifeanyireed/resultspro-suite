package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"service_campuspro.resultspro.ng/db"
	"service_campuspro.resultspro.ng/middleware"
)

func withAuthContext(r *http.Request, tenantID, userID string, roles []string) *http.Request {
	ctx := context.WithValue(r.Context(), middleware.TenantContextKey, tenantID)
	ctx = context.WithValue(ctx, middleware.UserContextKey, userID)
	ctx = context.WithValue(ctx, middleware.UserRolesContextKey, roles)
	return r.WithContext(ctx)
}

func TestTransportCrewRBACAndValidation(t *testing.T) {
	db.InitRedis()

	t.Run("non-crew roles are forbidden on trip start, end, ping, and boarding", func(t *testing.T) {
		cases := []struct {
			name    string
			handler http.HandlerFunc
			body    string
		}{
			{"start", HandleCampusTransportTripStart, `{"route_id":"r-1","direction":"MORNING_PICKUP"}`},
			{"end", HandleCampusTransportTripEnd, `{"trip_id":"t-1"}`},
			{"ping", HandleCampusTransportPing, `{"trip_id":"t-1","route_id":"r-1","lat":6.52,"lng":3.38}`},
			{"boarding", HandleCampusTransportBoarding, `{"trip_id":"t-1","route_id":"r-1","student_id":"s-1","event_type":"BOARDED"}`},
		}

		for _, role := range []string{"parent", "student", "teacher", "school_admin", "admin"} {
			for _, tc := range cases {
				req := httptest.NewRequest(http.MethodPost, "/api/v1/campus/transport/"+tc.name, bytes.NewBufferString(tc.body))
				req = withAuthContext(req, "tenant-greenwoodhigh", "usr-1", []string{role})
				rr := httptest.NewRecorder()
				tc.handler(rr, req)
				if rr.Code != http.StatusForbidden {
					t.Fatalf("role=%s endpoint=%s expected 403, got %d (%s)", role, tc.name, rr.Code, rr.Body.String())
				}
			}
		}
	})

	t.Run("parent and student are forbidden on transport activity", func(t *testing.T) {
		for _, role := range []string{"parent", "student", "teacher", "tutor", "agent"} {
			req := httptest.NewRequest(http.MethodGet, "/api/v1/campus/transport/activity", nil)
			req = withAuthContext(req, "tenant-greenwoodhigh", "usr-1", []string{role})
			rr := httptest.NewRecorder()
			HandleCampusTransportActivity(rr, req)
			if rr.Code != http.StatusForbidden {
				t.Fatalf("role=%s expected 403 on activity, got %d", role, rr.Code)
			}
		}
	})

	t.Run("ping rejects invalid lat/lng and ignores low accuracy", func(t *testing.T) {
		badBody, _ := json.Marshal(map[string]interface{}{
			"trip_id": "t-1", "route_id": "r-1", "lat": 120.0, "lng": 3.38,
		})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/campus/transport/ping", bytes.NewReader(badBody))
		req = withAuthContext(req, "tenant-greenwoodhigh", "usr-drv", []string{"driver"})
		rr := httptest.NewRecorder()
		HandleCampusTransportPing(rr, req)
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for invalid lat, got %d", rr.Code)
		}

		lowAccBody, _ := json.Marshal(map[string]interface{}{
			"trip_id": "t-1", "route_id": "r-1", "lat": 6.52, "lng": 3.38, "accuracy_m": 250.0,
		})
		req2 := httptest.NewRequest(http.MethodPost, "/api/v1/campus/transport/ping", bytes.NewReader(lowAccBody))
		req2 = withAuthContext(req2, "tenant-greenwoodhigh", "usr-drv", []string{"assistant_driver"})
		rr2 := httptest.NewRecorder()
		HandleCampusTransportPing(rr2, req2)
		if rr2.Code != http.StatusAccepted {
			t.Fatalf("expected 202 for low accuracy ping, got %d (%s)", rr2.Code, rr2.Body.String())
		}
		if !bytes.Contains(rr2.Body.Bytes(), []byte(`"ignored":true`)) {
			t.Fatalf("expected ignored:true in response, got %s", rr2.Body.String())
		}
	})
}

func TestTransportTelemetryHelpersAndRedisRoundTrip(t *testing.T) {
	db.InitRedis()
	ctx := context.Background()

	dist := haversineKm(6.5244, 3.3792, 6.5355, 3.3890)
	if dist <= 1.0 || dist >= 3.0 {
		t.Fatalf("unexpected Lagos haversine distance: %f km", dist)
	}
	if eta := estimateETAMinutes(dist, 30); eta < 1 || eta > 10 {
		t.Fatalf("unexpected ETA at 30km/h: %d min", eta)
	}
	if eta := estimateETAMinutes(dist, 0); eta < 1 {
		t.Fatalf("expected positive fallback ETA, got %d", eta)
	}

	if st, _ := computeSignalState(time.Now().Add(-20 * time.Second)); st != "LIVE" {
		t.Fatalf("expected LIVE signal, got %s", st)
	}
	if st, _ := computeSignalState(time.Now().Add(-150 * time.Second)); st != "STALE" {
		t.Fatalf("expected STALE signal, got %s", st)
	}

	tel := LiveBusTelemetry{
		TripID:       "trip-123",
		RouteID:      "route-abc",
		Direction:    "MORNING_PICKUP",
		Lat:          6.5244,
		Lng:          3.3792,
		Heading:      145.5,
		SpeedKmh:     28.4,
		AccuracyM:    8.0,
		DriverUserID: "usr-drv",
		DriverRole:   "driver",
		UpdatedAt:    time.Now().UTC().Format(time.RFC3339),
	}
	if err := setLiveTelemetry(ctx, "tenant-greenwoodhigh", "route-abc", tel); err != nil {
		t.Fatalf("setLiveTelemetry failed: %v", err)
	}
	got, ok := getLiveTelemetry(ctx, "tenant-greenwoodhigh", "route-abc")
	if !ok || got.TripID != "trip-123" || got.Lat != 6.5244 {
		t.Fatalf("unexpected telemetry round-trip result: ok=%v got=%+v", ok, got)
	}
	deleteLiveTelemetry(ctx, "tenant-greenwoodhigh", "route-abc")
	if _, ok := getLiveTelemetry(ctx, "tenant-greenwoodhigh", "route-abc"); ok {
		t.Fatalf("expected live telemetry to be deleted after end trip")
	}
}

func TestResolveRouteStopsAndComputeLiveETAs(t *testing.T) {
	stops := resolveRouteStops("", "Admiralty Way → Ikate Elegushi → Campus Gate", 6.5355, 3.3890)
	if len(stops) != 3 {
		t.Fatalf("expected 3 stops from summary, got %d", len(stops))
	}
	if stops[0].Name != "Admiralty Way" || stops[2].Name != "Campus Gate" {
		t.Fatalf("unexpected stop names: %+v", stops)
	}

	// Place bus right at the first stop
	live := computeLiveStopETAs(stops, stops[0].Lat, stops[0].Lng, 25.0, "MORNING_PICKUP", true)
	if len(live) != 3 {
		t.Fatalf("expected 3 live stops, got %d", len(live))
	}
	if live[0].Status != "PASSED" {
		t.Fatalf("expected stop 0 to be PASSED when bus is at stop 0, got %s", live[0].Status)
	}
	if live[1].Status != "NEXT" || live[1].ETAMinutes < 1 {
		t.Fatalf("expected stop 1 to be NEXT with positive ETA, got %+v", live[1])
	}
	if live[2].Status != "UPCOMING" {
		t.Fatalf("expected stop 2 to be UPCOMING, got %s", live[2].Status)
	}
}

func TestShouldDispatchBusStopApproachingAlert(t *testing.T) {
	db.InitRedis()
	if shouldDispatchBusStopApproachingAlert(context.Background(), "tenant-a", "trip-stop-1", "Ikate", 3.5, 12) {
		t.Fatal("did not expect stop alert when far away")
	}
	if !shouldDispatchBusStopApproachingAlert(context.Background(), "tenant-a", "trip-stop-1", "Ikate", 0.8, 3) {
		t.Fatal("expected first stop approaching alert to fire")
	}
	if shouldDispatchBusStopApproachingAlert(context.Background(), "tenant-a", "trip-stop-1", "Ikate", 0.6, 2) {
		t.Fatal("expected duplicate stop alert for same trip+stop to be suppressed")
	}
	if !shouldDispatchBusStopApproachingAlert(context.Background(), "tenant-a", "trip-stop-1", "Chevron", 0.6, 2) {
		t.Fatal("expected separate stop on same trip to receive its own alert")
	}
}
