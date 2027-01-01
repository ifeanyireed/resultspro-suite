package handlers

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"service_campuspro.resultspro.ng/db"
	"service_campuspro.resultspro.ng/middleware"
)

const (
	transportLiveRedisTTLSeconds = 600 // 10 minutes
	transportSignalStaleSeconds  = 90
	transportPersistIntervalSec  = 30
	transportDefaultSchoolLat    = 6.5355
	transportDefaultSchoolLng    = 3.3890
)

// LiveBusTelemetry represents the hot GPS fix stored in Upstash Redis.
type LiveBusTelemetry struct {
	TripID       string  `json:"trip_id"`
	RouteID      string  `json:"route_id"`
	Direction    string  `json:"direction"`
	Lat          float64 `json:"lat"`
	Lng          float64 `json:"lng"`
	Heading      float64 `json:"heading"`
	SpeedKmh     float64 `json:"speed_kmh"`
	AccuracyM    float64 `json:"accuracy_m"`
	DriverUserID string  `json:"driver_user_id"`
	DriverRole   string  `json:"driver_role"`
	UpdatedAt    string  `json:"updated_at"`
	PersistedAt  string  `json:"persisted_at"`
}

func transportLiveKey(tenantID, routeID string) string {
	if db.GlobalRedis == nil {
		db.InitRedis()
	}
	return db.GlobalRedis.BuildKey("school_"+tenantID, "transport_live", routeID)
}

func getLiveTelemetry(ctx context.Context, tenantID, routeID string) (*LiveBusTelemetry, bool) {
	if db.GlobalRedis == nil {
		db.InitRedis()
	}
	var tel LiveBusTelemetry
	if ok := db.GlobalRedis.GetJSON(ctx, transportLiveKey(tenantID, routeID), &tel); !ok {
		return nil, false
	}
	return &tel, true
}

func setLiveTelemetry(ctx context.Context, tenantID, routeID string, tel LiveBusTelemetry) error {
	if db.GlobalRedis == nil {
		db.InitRedis()
	}
	return db.GlobalRedis.SetJSON(ctx, transportLiveKey(tenantID, routeID), tel, transportLiveRedisTTLSeconds)
}

func deleteLiveTelemetry(ctx context.Context, tenantID, routeID string) {
	if db.GlobalRedis == nil {
		db.InitRedis()
	}
	_ = db.GlobalRedis.Delete(ctx, transportLiveKey(tenantID, routeID))
}

func ensureTransportLiveSchema() {
	if db.DB == nil {
		return
	}
	stmts := []string{
		"ALTER TABLE campus_transport_routes ADD COLUMN IF NOT EXISTS driver_user_id VARCHAR(64) DEFAULT ''",
		"ALTER TABLE campus_transport_routes ADD COLUMN IF NOT EXISTS assistant_driver_name VARCHAR(128) DEFAULT ''",
		"ALTER TABLE campus_transport_routes ADD COLUMN IF NOT EXISTS assistant_driver_phone VARCHAR(64) DEFAULT ''",
		"ALTER TABLE campus_transport_routes ADD COLUMN IF NOT EXISTS assistant_driver_user_id VARCHAR(64) DEFAULT ''",
		"ALTER TABLE campus_transport_routes ADD COLUMN IF NOT EXISTS school_lat DOUBLE PRECISION DEFAULT 6.5355",
		"ALTER TABLE campus_transport_routes ADD COLUMN IF NOT EXISTS school_lng DOUBLE PRECISION DEFAULT 3.3890",
		"ALTER TABLE campus_transport_routes ADD COLUMN IF NOT EXISTS stops_json TEXT DEFAULT '[]'",
		`CREATE TABLE IF NOT EXISTS campus_transport_trips (
			id VARCHAR(64) PRIMARY KEY,
			tenant_id VARCHAR(64) NOT NULL,
			campus_id VARCHAR(64) DEFAULT '',
			route_id VARCHAR(64) NOT NULL,
			route_name VARCHAR(128) NOT NULL,
			bus_number VARCHAR(64) DEFAULT '',
			direction VARCHAR(32) NOT NULL DEFAULT 'MORNING_PICKUP',
			status VARCHAR(32) NOT NULL DEFAULT 'IN_PROGRESS',
			started_by_user_id VARCHAR(64) NOT NULL,
			started_by_name VARCHAR(128) DEFAULT '',
			started_by_role VARCHAR(32) DEFAULT 'driver',
			ended_by_user_id VARCHAR(64) DEFAULT '',
			started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
			ended_at TIMESTAMP WITH TIME ZONE,
			last_ping_at TIMESTAMP WITH TIME ZONE,
			last_lat DOUBLE PRECISION,
			last_lng DOUBLE PRECISION,
			last_speed_kmh DOUBLE PRECISION DEFAULT 0,
			last_heading DOUBLE PRECISION DEFAULT 0,
			pings_count INT NOT NULL DEFAULT 0,
			boarded_count INT NOT NULL DEFAULT 0,
			dropped_off_count INT NOT NULL DEFAULT 0,
			absent_count INT NOT NULL DEFAULT 0,
			total_riders INT NOT NULL DEFAULT 0,
			created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS campus_transport_boarding_events (
			id VARCHAR(64) PRIMARY KEY,
			tenant_id VARCHAR(64) NOT NULL,
			trip_id VARCHAR(64) NOT NULL,
			route_id VARCHAR(64) NOT NULL,
			rider_id VARCHAR(64) NOT NULL DEFAULT '',
			student_id VARCHAR(64) NOT NULL,
			student_name VARCHAR(128) NOT NULL,
			pickup_stop VARCHAR(128) DEFAULT '',
			event_type VARCHAR(32) NOT NULL,
			lat DOUBLE PRECISION,
			lng DOUBLE PRECISION,
			recorded_by_user_id VARCHAR(64) NOT NULL,
			recorded_by_role VARCHAR(32) DEFAULT 'driver',
			notes TEXT DEFAULT '',
			recorded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
		)`,
		"CREATE INDEX IF NOT EXISTS idx_campus_transport_trips_tenant_status ON campus_transport_trips(tenant_id, status)",
		"CREATE INDEX IF NOT EXISTS idx_campus_transport_trips_route_started ON campus_transport_trips(tenant_id, route_id, started_at DESC)",
		"CREATE INDEX IF NOT EXISTS idx_campus_transport_boarding_trip_student ON campus_transport_boarding_events(tenant_id, trip_id, student_id)",
	}
	for _, stmt := range stmts {
		_, _ = db.DB.Exec(stmt)
	}
}

func haversineKm(lat1, lng1, lat2, lng2 float64) float64 {
	const earthRadiusKm = 6371.0
	dLat := (lat2 - lat1) * math.Pi / 180.0
	dLng := (lng2 - lng1) * math.Pi / 180.0
	rLat1 := lat1 * math.Pi / 180.0
	rLat2 := lat2 * math.Pi / 180.0
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Sin(dLng/2)*math.Sin(dLng/2)*math.Cos(rLat1)*math.Cos(rLat2)
	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	return math.Round(earthRadiusKm*c*100) / 100
}

func estimateETAMinutes(distKm, speedKmh float64) int {
	if distKm <= 0.05 {
		return 1
	}
	effSpeed := speedKmh
	if effSpeed < 8 {
		effSpeed = 22.0 // urban Lagos fallback average
	}
	mins := int(math.Ceil((distKm / effSpeed) * 60.0))
	if mins < 1 {
		return 1
	}
	if mins > 240 {
		return 240
	}
	return mins
}

// RouteStop represents a configured bus stop along a transport corridor.
type RouteStop struct {
	Name          string  `json:"name"`
	Lat           float64 `json:"lat"`
	Lng           float64 `json:"lng"`
	Order         int     `json:"order"`
	ScheduledTime string  `json:"scheduled_time"`
}

// LiveRouteStop represents a bus stop enriched with real-time distance, ETA, and progression status.
type LiveRouteStop struct {
	Name          string  `json:"name"`
	Lat           float64 `json:"lat"`
	Lng           float64 `json:"lng"`
	Order         int     `json:"order"`
	ScheduledTime string  `json:"scheduled_time"`
	DistanceKm    float64 `json:"distance_km"`
	ETAMinutes    int     `json:"eta_minutes"`
	ETA           string  `json:"eta"`
	Status        string  `json:"status"` // PASSED | NEXT | UPCOMING
}

func resolveRouteStops(stopsJSON, stopsSummary string, schoolLat, schoolLng float64) []RouteStop {
	if schoolLat == 0 {
		schoolLat = transportDefaultSchoolLat
	}
	if schoolLng == 0 {
		schoolLng = transportDefaultSchoolLng
	}

	var parsed []RouteStop
	if strings.TrimSpace(stopsJSON) != "" && strings.TrimSpace(stopsJSON) != "[]" {
		_ = json.Unmarshal([]byte(stopsJSON), &parsed)
	}
	if len(parsed) > 0 {
		for i := range parsed {
			if parsed[i].Order <= 0 {
				parsed[i].Order = i + 1
			}
			if parsed[i].Lat == 0 || parsed[i].Lng == 0 {
				offset := float64(len(parsed)-i) * 0.008
				parsed[i].Lat = math.Round((schoolLat-offset)*1000000) / 1000000
				parsed[i].Lng = math.Round((schoolLng-offset)*1000000) / 1000000
			}
		}
		return parsed
	}

	cleanSummary := strings.ReplaceAll(stopsSummary, "→", ",")
	cleanSummary = strings.ReplaceAll(cleanSummary, "->", ",")
	parts := strings.Split(cleanSummary, ",")
	var names []string
	for _, p := range parts {
		if trimmed := strings.TrimSpace(p); trimmed != "" {
			names = append(names, trimmed)
		}
	}
	if len(names) == 0 {
		return nil
	}

	out := make([]RouteStop, 0, len(names))
	for i, name := range names {
		isLast := i == len(names)-1 && strings.Contains(strings.ToLower(name), "campus")
		var lat, lng float64
		if isLast {
			lat, lng = schoolLat, schoolLng
		} else {
			step := float64(len(names)-i) * 0.008
			lat = math.Round((schoolLat-step)*1000000) / 1000000
			lng = math.Round((schoolLng-step*0.8)*1000000) / 1000000
		}
		out = append(out, RouteStop{
			Name:  name,
			Lat:   lat,
			Lng:   lng,
			Order: i + 1,
		})
	}
	return out
}

func computeLiveStopETAs(stops []RouteStop, busLat, busLng, speedKmh float64, direction string, isLive bool) []LiveRouteStop {
	if len(stops) == 0 {
		return []LiveRouteStop{}
	}
	ordered := make([]RouteStop, len(stops))
	copy(ordered, stops)
	if strings.EqualFold(strings.TrimSpace(direction), "AFTERNOON_DROPOFF") {
		for i, j := 0, len(ordered)-1; i < j; i, j = i+1, j-1 {
			ordered[i], ordered[j] = ordered[j], ordered[i]
		}
	}

	out := make([]LiveRouteStop, 0, len(ordered))
	if !isLive || !validLatLng(busLat, busLng) {
		for _, s := range ordered {
			etaStr := s.ScheduledTime
			if etaStr == "" {
				etaStr = "Scheduled"
			}
			out = append(out, LiveRouteStop{
				Name:          s.Name,
				Lat:           s.Lat,
				Lng:           s.Lng,
				Order:         s.Order,
				ScheduledTime: s.ScheduledTime,
				Status:        "UPCOMING",
				ETA:           etaStr,
			})
		}
		return out
	}

	// Identify closest stop as progression anchor
	closestIdx := 0
	minDist := math.MaxFloat64
	dists := make([]float64, len(ordered))
	for i, s := range ordered {
		d := haversineKm(busLat, busLng, s.Lat, s.Lng)
		dists[i] = d
		if d < minDist {
			minDist = d
			closestIdx = i
		}
	}

	nextAssigned := false
	for i, s := range ordered {
		d := dists[i]
		etaMins := estimateETAMinutes(d, speedKmh)
		status := "UPCOMING"
		if i < closestIdx || (i == closestIdx && d <= 0.25) {
			status = "PASSED"
			etaMins = 0
		} else if !nextAssigned {
			status = "NEXT"
			nextAssigned = true
		}

		etaLabel := fmt.Sprintf("%d min", etaMins)
		if status == "PASSED" {
			etaLabel = "Passed"
		}
		out = append(out, LiveRouteStop{
			Name:          s.Name,
			Lat:           s.Lat,
			Lng:           s.Lng,
			Order:         s.Order,
			ScheduledTime: s.ScheduledTime,
			DistanceKm:    d,
			ETAMinutes:    etaMins,
			ETA:           etaLabel,
			Status:        status,
		})
	}
	return out
}

func matchStopForRider(pickupStop string, stops []LiveRouteStop) (LiveRouteStop, bool) {
	needle := strings.ToLower(strings.TrimSpace(pickupStop))
	if needle == "" || len(stops) == 0 {
		return LiveRouteStop{}, false
	}
	for _, s := range stops {
		cand := strings.ToLower(strings.TrimSpace(s.Name))
		if cand == "" {
			continue
		}
		if strings.Contains(needle, cand) || strings.Contains(cand, needle) {
			return s, true
		}
	}
	return LiveRouteStop{}, false
}

func computeSignalState(updatedAt time.Time) (string, int) {
	if updatedAt.IsZero() {
		return "STALE", 9999
	}
	age := int(time.Since(updatedAt).Seconds())
	if age < 0 {
		age = 0
	}
	if age <= transportSignalStaleSeconds {
		return "LIVE", age
	}
	return "STALE", age
}

func validLatLng(lat, lng float64) bool {
	if math.IsNaN(lat) || math.IsNaN(lng) || math.IsInf(lat, 0) || math.IsInf(lng, 0) {
		return false
	}
	return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && (lat != 0 || lng != 0)
}

func requireTransportCrew(w http.ResponseWriter, r *http.Request) (string, string, bool) {
	roles := middleware.GetUserRoles(r)
	if !middleware.IsTransportCrewRole(roles) {
		JSONError(w, http.StatusForbidden, "Forbidden: Driver or Assistant Driver role required")
		return "", "", false
	}
	primaryRole := "driver"
	for _, rl := range roles {
		switch strings.ToLower(strings.TrimSpace(rl)) {
		case "assistant_driver", "ass_driver", "assistant-driver", "assistant driver", "ass driver", "bus_attendant", "bus attendant", "attendant":
			primaryRole = "assistant_driver"
		}
	}
	return middleware.GetUserID(r), primaryRole, true
}

func formatRoleLabel(roles []string) string {
	if middleware.IsPrincipalOrAdminRole(roles) {
		return "admin"
	}
	if middleware.IsTransportCrewRole(roles) {
		for _, rl := range roles {
			switch strings.ToLower(strings.TrimSpace(rl)) {
			case "assistant_driver", "ass_driver", "assistant-driver", "assistant driver", "ass driver", "bus_attendant", "bus attendant", "attendant":
				return "assistant_driver"
			}
		}
		return "driver"
	}
	for _, rl := range roles {
		if strings.ToLower(strings.TrimSpace(rl)) == "parent" {
			return "parent"
		}
		if strings.ToLower(strings.TrimSpace(rl)) == "student" {
			return "student"
		}
		if strings.ToLower(strings.TrimSpace(rl)) == "teacher" {
			return "teacher"
		}
	}
	if len(roles) > 0 {
		return roles[0]
	}
	return "user"
}

func loadTripRiderStatuses(tenantID, tripID string) map[string]struct {
	eventType  string
	recordedAt time.Time
} {
	out := make(map[string]struct {
		eventType  string
		recordedAt time.Time
	})
	if db.DB == nil || tripID == "" {
		return out
	}
	rows, err := db.DB.Query(`
		SELECT student_id, event_type, recorded_at
		FROM campus_transport_boarding_events
		WHERE tenant_id = ? AND trip_id = ?
		ORDER BY recorded_at ASC
	`, tenantID, tripID)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var sid, ev string
		var ts time.Time
		if err := rows.Scan(&sid, &ev, &ts); err == nil {
			out[sid] = struct {
				eventType  string
				recordedAt time.Time
			}{eventType: strings.ToUpper(ev), recordedAt: ts}
		}
	}
	return out
}

func recountTripBoarding(tenantID, tripID string) (boarded, droppedOff, absent int) {
	statuses := loadTripRiderStatuses(tenantID, tripID)
	for _, st := range statuses {
		switch st.eventType {
		case "BOARDED":
			boarded++
		case "DROPPED_OFF":
			droppedOff++
		case "ABSENT":
			absent++
		}
	}
	return
}

// HandleCampusTransportTripStart starts an Uber-style driver/assistant-driver trip on a bus route.
func HandleCampusTransportTripStart(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	userID, crewRole, ok := requireTransportCrew(w, r)
	if !ok {
		return
	}

	var input struct {
		RouteID       string   `json:"route_id"`
		Direction     string   `json:"direction"`
		Lat           *float64 `json:"lat"`
		Lng           *float64 `json:"lng"`
		StartedByName string   `json:"started_by_name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON body")
		return
	}
	input.RouteID = strings.TrimSpace(input.RouteID)
	if input.RouteID == "" {
		JSONError(w, http.StatusBadRequest, "route_id is required")
		return
	}
	direction := strings.ToUpper(strings.TrimSpace(input.Direction))
	if direction != "AFTERNOON_DROPOFF" {
		direction = "MORNING_PICKUP"
	}

	ensureTransportLiveSchema()

	var routeName, busNumber, driverName, driverPhone, driverUID, asstUID, asstName, campusID string
	var schoolLat, schoolLng float64
	err := db.DB.QueryRow(`
		SELECT route_name, COALESCE(bus_number,''), COALESCE(driver_name,''), COALESCE(driver_phone,''),
		       COALESCE(driver_user_id,''), COALESCE(assistant_driver_user_id,''), COALESCE(assistant_driver_name,''),
		       COALESCE(campus_id,''), COALESCE(school_lat, 6.5355), COALESCE(school_lng, 3.3890)
		FROM campus_transport_routes
		WHERE id = ? AND tenant_id = ?
	`, input.RouteID, tenantID).Scan(
		&routeName, &busNumber, &driverName, &driverPhone,
		&driverUID, &asstUID, &asstName, &campusID, &schoolLat, &schoolLng,
	)
	if err == sql.ErrNoRows {
		JSONError(w, http.StatusNotFound, "Transport route not found")
		return
	} else if err != nil {
		JSONError(w, http.StatusInternalServerError, fmt.Sprintf("Failed to load route: %v", err))
		return
	}

	// If explicit crew user IDs are configured on the route, enforce assignment match.
	if (driverUID != "" || asstUID != "") && userID != driverUID && userID != asstUID {
		JSONError(w, http.StatusForbidden, "Forbidden: you are not assigned to this bus route")
		return
	}

	// Close any stale IN_PROGRESS trips on this route.
	_, _ = db.DB.Exec(`
		UPDATE campus_transport_trips
		SET status = 'COMPLETED', ended_at = CURRENT_TIMESTAMP, ended_by_user_id = ?, updated_at = CURRENT_TIMESTAMP
		WHERE tenant_id = ? AND route_id = ? AND status = 'IN_PROGRESS'
	`, userID, tenantID, input.RouteID)

	var totalRiders int
	_ = db.DB.QueryRow(`SELECT COUNT(*) FROM campus_transport_riders WHERE tenant_id = ? AND route_id = ? AND status = 'ACTIVE'`, tenantID, input.RouteID).Scan(&totalRiders)

	startedByName := strings.TrimSpace(input.StartedByName)
	if startedByName == "" {
		if crewRole == "assistant_driver" && asstName != "" {
			startedByName = asstName
		} else if driverName != "" {
			startedByName = driverName
		} else {
			startedByName = middleware.GetUserEmail(r)
		}
	}

	tripID := uuid.New().String()
	now := time.Now().UTC()

	var initLat interface{}
	var initLng interface{}
	var lastPingAt interface{}
	pingsCount := 0
	if input.Lat != nil && input.Lng != nil && validLatLng(*input.Lat, *input.Lng) {
		initLat = *input.Lat
		initLng = *input.Lng
		lastPingAt = now
		pingsCount = 1
	}

	_, err = db.DB.Exec(`
		INSERT INTO campus_transport_trips (
			id, tenant_id, campus_id, route_id, route_name, bus_number, direction, status,
			started_by_user_id, started_by_name, started_by_role, started_at, last_ping_at,
			last_lat, last_lng, pings_count, total_riders
		) VALUES (?, ?, ?, ?, ?, ?, ?, 'IN_PROGRESS', ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, tripID, tenantID, campusID, input.RouteID, routeName, busNumber, direction,
		userID, startedByName, crewRole, now, lastPingAt, initLat, initLng, pingsCount, totalRiders)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, fmt.Sprintf("Failed to start trip: %v", err))
		return
	}

	_, _ = db.DB.Exec(`UPDATE campus_transport_routes SET gps_status = 'EN_ROUTE', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?`, input.RouteID, tenantID)

	if input.Lat != nil && input.Lng != nil && validLatLng(*input.Lat, *input.Lng) {
		_ = setLiveTelemetry(r.Context(), tenantID, input.RouteID, LiveBusTelemetry{
			TripID:       tripID,
			RouteID:      input.RouteID,
			Direction:    direction,
			Lat:          *input.Lat,
			Lng:          *input.Lng,
			DriverUserID: userID,
			DriverRole:   crewRole,
			UpdatedAt:    now.Format(time.RFC3339),
			PersistedAt:  now.Format(time.RFC3339),
		})
	} else {
		deleteLiveTelemetry(r.Context(), tenantID, input.RouteID)
	}

	riders := fetchRouteRidersWithStatus(tenantID, input.RouteID, tripID)

	dispatchCampusPushAsync(tenantID, CampusPushRequest{
		Roles:         []string{"parent", "school_admin", "admin"},
		Title:         "School Bus Departed",
		Body:          fmt.Sprintf("%s (%s) is now en route.", routeName, busNumber),
		Route:         "transport",
		Type:          "bus_trip_started",
		ReferenceID:   tripID,
		ExcludeUserID: userID,
	})

	JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"trip": map[string]interface{}{
			"id":                tripID,
			"route_id":          input.RouteID,
			"route_name":        routeName,
			"bus_number":        busNumber,
			"direction":         direction,
			"status":            "IN_PROGRESS",
			"started_by_name":   startedByName,
			"started_by_role":   crewRole,
			"started_at":        now.Format(time.RFC3339),
			"boarded_count":     0,
			"dropped_off_count": 0,
			"absent_count":      0,
			"total_riders":      totalRiders,
		},
		"route": map[string]interface{}{
			"id":             input.RouteID,
			"route_name":     routeName,
			"bus_number":     busNumber,
			"driver_name":    driverName,
			"driver_phone":   driverPhone,
			"school_lat":     schoolLat,
			"school_lng":     schoolLng,
			"gps_status":     "EN_ROUTE",
		},
		"riders": riders,
	})
}

// HandleCampusTransportTripEnd ends an active trip and clears live Redis coordinates immediately.
func HandleCampusTransportTripEnd(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	userID, _, ok := requireTransportCrew(w, r)
	if !ok {
		return
	}

	var input struct {
		TripID  string   `json:"trip_id"`
		RouteID string   `json:"route_id"`
		Lat     *float64 `json:"lat"`
		Lng     *float64 `json:"lng"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON body")
		return
	}
	input.TripID = strings.TrimSpace(input.TripID)
	input.RouteID = strings.TrimSpace(input.RouteID)
	if input.TripID == "" && input.RouteID == "" {
		JSONError(w, http.StatusBadRequest, "trip_id or route_id is required")
		return
	}

	ensureTransportLiveSchema()

	var resolvedTripID, resolvedRouteID string
	var err error
	if input.TripID != "" {
		err = db.DB.QueryRow(`SELECT id, route_id FROM campus_transport_trips WHERE id = ? AND tenant_id = ?`, input.TripID, tenantID).Scan(&resolvedTripID, &resolvedRouteID)
	} else {
		err = db.DB.QueryRow(`SELECT id, route_id FROM campus_transport_trips WHERE route_id = ? AND tenant_id = ? AND status = 'IN_PROGRESS' ORDER BY started_at DESC LIMIT 1`, input.RouteID, tenantID).Scan(&resolvedTripID, &resolvedRouteID)
	}
	if err == sql.ErrNoRows {
		if input.RouteID != "" {
			deleteLiveTelemetry(r.Context(), tenantID, input.RouteID)
		}
		JSONError(w, http.StatusNotFound, "Active trip not found")
		return
	} else if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to look up trip")
		return
	}

	now := time.Now().UTC()
	boarded, droppedOff, absent := recountTripBoarding(tenantID, resolvedTripID)
	_, err = db.DB.Exec(`
		UPDATE campus_transport_trips
		SET status = 'COMPLETED', ended_at = ?, ended_by_user_id = ?,
		    boarded_count = ?, dropped_off_count = ?, absent_count = ?, updated_at = ?
		WHERE id = ? AND tenant_id = ?
	`, now, userID, boarded, droppedOff, absent, now, resolvedTripID, tenantID)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to end trip")
		return
	}

	_, _ = db.DB.Exec(`UPDATE campus_transport_routes SET gps_status = 'PARKED_ON_CAMPUS', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?`, resolvedRouteID, tenantID)
	deleteLiveTelemetry(r.Context(), tenantID, resolvedRouteID)

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"message": "Trip completed and live location stopped",
		"trip": map[string]interface{}{
			"id":                resolvedTripID,
			"route_id":          resolvedRouteID,
			"status":            "COMPLETED",
			"ended_at":          now.Format(time.RFC3339),
			"boarded_count":     boarded,
			"dropped_off_count": droppedOff,
			"absent_count":      absent,
		},
	})
}

// HandleCampusTransportPing ingests driver/assistant-driver GPS fixes into Upstash Redis.
func HandleCampusTransportPing(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	userID, crewRole, ok := requireTransportCrew(w, r)
	if !ok {
		return
	}

	var input struct {
		TripID    string  `json:"trip_id"`
		RouteID   string  `json:"route_id"`
		Lat       float64 `json:"lat"`
		Lng       float64 `json:"lng"`
		Heading   float64 `json:"heading"`
		SpeedKmh  float64 `json:"speed_kmh"`
		AccuracyM float64 `json:"accuracy_m"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON body")
		return
	}
	input.TripID = strings.TrimSpace(input.TripID)
	input.RouteID = strings.TrimSpace(input.RouteID)
	if input.TripID == "" || input.RouteID == "" {
		JSONError(w, http.StatusBadRequest, "trip_id and route_id are required")
		return
	}
	if !validLatLng(input.Lat, input.Lng) {
		JSONError(w, http.StatusBadRequest, "Invalid latitude or longitude")
		return
	}
	if input.AccuracyM > 150 {
		JSONResponse(w, http.StatusAccepted, map[string]interface{}{
			"ok":      true,
			"ignored": true,
			"reason":  "low_accuracy",
		})
		return
	}
	if input.SpeedKmh < 0 {
		input.SpeedKmh = 0
	}

	var tripStatus, direction string
	var schoolLat, schoolLng float64
	schoolLat = transportDefaultSchoolLat
	schoolLng = transportDefaultSchoolLng
	if db.DB != nil {
		err := db.DB.QueryRow(`SELECT status, direction FROM campus_transport_trips WHERE id = ? AND tenant_id = ?`, input.TripID, tenantID).Scan(&tripStatus, &direction)
		if err == sql.ErrNoRows {
			JSONError(w, http.StatusNotFound, "Trip not found")
			return
		} else if err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to verify trip")
			return
		}
		if tripStatus != "IN_PROGRESS" {
			JSONError(w, http.StatusConflict, "Trip is no longer in progress")
			return
		}
		var dbSLat, dbSLng sql.NullFloat64
		_ = db.DB.QueryRow(`SELECT school_lat, school_lng FROM campus_transport_routes WHERE id = ? AND tenant_id = ?`, input.RouteID, tenantID).Scan(&dbSLat, &dbSLng)
		if dbSLat.Valid && dbSLat.Float64 != 0 {
			schoolLat = dbSLat.Float64
		}
		if dbSLng.Valid && dbSLng.Float64 != 0 {
			schoolLng = dbSLng.Float64
		}
	}

	now := time.Now().UTC()
	prev, hasPrev := getLiveTelemetry(r.Context(), tenantID, input.RouteID)
	shouldPersist := true
	persistedAt := now.Format(time.RFC3339)
	if hasPrev && prev.PersistedAt != "" {
		if t, err := time.Parse(time.RFC3339, prev.PersistedAt); err == nil {
			if now.Sub(t).Seconds() < transportPersistIntervalSec {
				shouldPersist = false
				persistedAt = prev.PersistedAt
			}
		}
	}

	tel := LiveBusTelemetry{
		TripID:       input.TripID,
		RouteID:      input.RouteID,
		Direction:    direction,
		Lat:          input.Lat,
		Lng:          input.Lng,
		Heading:      input.Heading,
		SpeedKmh:     math.Round(input.SpeedKmh*10) / 10,
		AccuracyM:    math.Round(input.AccuracyM*10) / 10,
		DriverUserID: userID,
		DriverRole:   crewRole,
		UpdatedAt:    now.Format(time.RFC3339),
		PersistedAt:  persistedAt,
	}
	_ = setLiveTelemetry(r.Context(), tenantID, input.RouteID, tel)

	if shouldPersist && db.DB != nil {
		_, _ = db.DB.Exec(`
			UPDATE campus_transport_trips
			SET last_ping_at = ?, last_lat = ?, last_lng = ?, last_speed_kmh = ?, last_heading = ?,
			    pings_count = pings_count + 1, updated_at = ?
			WHERE id = ? AND tenant_id = ?
		`, now, tel.Lat, tel.Lng, tel.SpeedKmh, tel.Heading, now, input.TripID, tenantID)
	}

	distKm := haversineKm(tel.Lat, tel.Lng, schoolLat, schoolLng)
	etaMins := estimateETAMinutes(distKm, tel.SpeedKmh)

	if shouldDispatchBusApproachingAlert(r.Context(), tenantID, input.TripID, distKm, etaMins) {
		routeName := "School Bus"
		busNumber := ""
		if db.DB != nil {
			var rN, bN sql.NullString
			_ = db.DB.QueryRow(`SELECT COALESCE(route_name, 'School Bus'), COALESCE(bus_number, '') FROM campus_transport_routes WHERE id = ? AND tenant_id = ?`, input.RouteID, tenantID).Scan(&rN, &bN)
			if strings.TrimSpace(rN.String) != "" {
				routeName = strings.TrimSpace(rN.String)
			}
			busNumber = strings.TrimSpace(bN.String)
		}
		etaLabel := etaMins
		if etaLabel < 1 {
			etaLabel = 1
		}
		busLabel := routeName
		if busNumber != "" {
			busLabel = fmt.Sprintf("%s (%s)", routeName, busNumber)
		}
		var routeParentEmails []string
		if db.DB != nil {
			pRows, pErr := db.DB.Query(`
				SELECT DISTINCT LOWER(COALESCE(p.email, ''))
				FROM campus_transport_riders r
				JOIN campus_parent_wards w ON r.tenant_id = w.tenant_id AND r.student_id = w.student_id
				JOIN campus_parents p ON w.tenant_id = p.tenant_id AND w.parent_id = p.id
				WHERE r.tenant_id = ? AND r.route_id = ? AND COALESCE(p.email, '') != ''
			`, tenantID, input.RouteID)
			if pErr == nil {
				defer pRows.Close()
				for pRows.Next() {
					var em string
					if scanErr := pRows.Scan(&em); scanErr == nil && strings.TrimSpace(em) != "" {
						routeParentEmails = append(routeParentEmails, strings.TrimSpace(em))
					}
				}
			}
		}
		pushReq := CampusPushRequest{
			Title:         "School Bus Approaching",
			Body:          fmt.Sprintf("%s is approximately %d min away.", busLabel, etaLabel),
			Route:         "transport",
			Type:          "bus_approaching",
			ReferenceID:   input.TripID,
			ExcludeUserID: userID,
		}
		if len(routeParentEmails) > 0 {
			pushReq.Emails = routeParentEmails
		} else {
			pushReq.Roles = []string{"parent"}
		}
		dispatchCampusPushAsync(tenantID, pushReq)
	}

	// Per-stop proximity alert for the NEXT stop on this route.
	if db.DB != nil {
		var stopsJSON, stopsSummary string
		_ = db.DB.QueryRow(`SELECT COALESCE(stops_json, '[]'), COALESCE(stops_summary, '') FROM campus_transport_routes WHERE id = ? AND tenant_id = ?`, input.RouteID, tenantID).
			Scan(&stopsJSON, &stopsSummary)
		routeStops := resolveRouteStops(stopsJSON, stopsSummary, schoolLat, schoolLng)
		liveStops := computeLiveStopETAs(routeStops, tel.Lat, tel.Lng, tel.SpeedKmh, direction, true)
		for _, ls := range liveStops {
			if ls.Status != "NEXT" {
				continue
			}
			if shouldDispatchBusStopApproachingAlert(r.Context(), tenantID, input.TripID, ls.Name, ls.DistanceKm, ls.ETAMinutes) {
				var stopParentEmails []string
				sRows, sErr := db.DB.Query(`
					SELECT DISTINCT LOWER(COALESCE(p.email, ''))
					FROM campus_transport_riders r
					JOIN campus_parent_wards w ON r.tenant_id = w.tenant_id AND r.student_id = w.student_id
					JOIN campus_parents p ON w.tenant_id = p.tenant_id AND w.parent_id = p.id
					WHERE r.tenant_id = ? AND r.route_id = ? AND COALESCE(p.email, '') != ''
					  AND (LOWER(COALESCE(r.pickup_stop, '')) LIKE ? OR ? LIKE '%' || LOWER(COALESCE(r.pickup_stop, '')) || '%')
				`, tenantID, input.RouteID, "%"+strings.ToLower(ls.Name)+"%", strings.ToLower(ls.Name))
				if sErr == nil {
					defer sRows.Close()
					for sRows.Next() {
						var em string
						if scanErr := sRows.Scan(&em); scanErr == nil && strings.TrimSpace(em) != "" {
							stopParentEmails = append(stopParentEmails, strings.TrimSpace(em))
						}
					}
				}
				if len(stopParentEmails) > 0 {
					etaLabel := ls.ETAMinutes
					if etaLabel < 1 {
						etaLabel = 1
					}
					dispatchCampusPushAsync(tenantID, CampusPushRequest{
						Emails:        stopParentEmails,
						Title:         fmt.Sprintf("Bus Approaching %s", ls.Name),
						Body:          fmt.Sprintf("Your child's bus is ~%d min away from %s.", etaLabel, ls.Name),
						Route:         "transport",
						Type:          "bus_stop_approaching",
						ReferenceID:   input.TripID,
						ExcludeUserID: userID,
					})
				}
			}
		}
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"ok":                    true,
		"signal_state":          "LIVE",
		"distance_to_school_km": distKm,
		"eta_minutes":           etaMins,
		"updated_at":            tel.UpdatedAt,
	})
}

// HandleCampusTransportBoarding records student boarding/drop-off/absent check-in events.
func HandleCampusTransportBoarding(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	userID, crewRole, ok := requireTransportCrew(w, r)
	if !ok {
		return
	}

	var input struct {
		TripID      string   `json:"trip_id"`
		RouteID     string   `json:"route_id"`
		RiderID     string   `json:"rider_id"`
		StudentID   string   `json:"student_id"`
		StudentName string   `json:"student_name"`
		PickupStop  string   `json:"pickup_stop"`
		EventType   string   `json:"event_type"`
		Lat         *float64 `json:"lat"`
		Lng         *float64 `json:"lng"`
		Notes       string   `json:"notes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid JSON body")
		return
	}
	input.TripID = strings.TrimSpace(input.TripID)
	input.RouteID = strings.TrimSpace(input.RouteID)
	input.StudentID = strings.TrimSpace(input.StudentID)
	eventType := strings.ToUpper(strings.TrimSpace(input.EventType))
	if input.TripID == "" || input.RouteID == "" || input.StudentID == "" {
		JSONError(w, http.StatusBadRequest, "trip_id, route_id, and student_id are required")
		return
	}
	if eventType != "BOARDED" && eventType != "DROPPED_OFF" && eventType != "ABSENT" {
		JSONError(w, http.StatusBadRequest, "event_type must be BOARDED, DROPPED_OFF, or ABSENT")
		return
	}

	ensureTransportLiveSchema()

	var tripStatus string
	err := db.DB.QueryRow(`SELECT status FROM campus_transport_trips WHERE id = ? AND tenant_id = ?`, input.TripID, tenantID).Scan(&tripStatus)
	if err == sql.ErrNoRows {
		JSONError(w, http.StatusNotFound, "Trip not found")
		return
	} else if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to verify trip")
		return
	}
	if tripStatus != "IN_PROGRESS" {
		JSONError(w, http.StatusConflict, "Cannot record boarding for a completed trip")
		return
	}

	if input.StudentName == "" || input.PickupStop == "" {
		var dbName, dbStop, dbRiderID string
		_ = db.DB.QueryRow(`
			SELECT id, student_name, pickup_stop
			FROM campus_transport_riders
			WHERE tenant_id = ? AND route_id = ? AND student_id = ?
			LIMIT 1
		`, tenantID, input.RouteID, input.StudentID).Scan(&dbRiderID, &dbName, &dbStop)
		if input.RiderID == "" {
			input.RiderID = dbRiderID
		}
		if input.StudentName == "" {
			input.StudentName = dbName
		}
		if input.PickupStop == "" {
			input.PickupStop = dbStop
		}
	}
	if input.StudentName == "" {
		input.StudentName = "Student"
	}

	eventID := uuid.New().String()
	now := time.Now().UTC()
	var evLat, evLng interface{}
	if input.Lat != nil && input.Lng != nil && validLatLng(*input.Lat, *input.Lng) {
		evLat = *input.Lat
		evLng = *input.Lng
	}

	_, err = db.DB.Exec(`
		INSERT INTO campus_transport_boarding_events (
			id, tenant_id, trip_id, route_id, rider_id, student_id, student_name, pickup_stop,
			event_type, lat, lng, recorded_by_user_id, recorded_by_role, notes, recorded_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, eventID, tenantID, input.TripID, input.RouteID, strings.TrimSpace(input.RiderID), input.StudentID,
		input.StudentName, strings.TrimSpace(input.PickupStop), eventType, evLat, evLng,
		userID, crewRole, strings.TrimSpace(input.Notes), now)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, fmt.Sprintf("Failed to record boarding event: %v", err))
		return
	}

	boardingVerb := "checked in"
	switch eventType {
	case "BOARDED":
		boardingVerb = "boarded the school bus"
	case "DROPPED_OFF":
		boardingVerb = "was dropped off safely"
	case "ABSENT":
		boardingVerb = "was marked absent at pickup"
	}
	parentEmails, parentUserIDs := resolveStudentParentContacts(tenantID, input.StudentID, input.StudentName)
	boardingReq := CampusPushRequest{
		Title:         "Bus Boarding Update",
		Body:          fmt.Sprintf("%s %s.", input.StudentName, boardingVerb),
		Route:         "transport",
		Type:          "bus_boarding_" + strings.ToLower(eventType),
		ReferenceID:   eventID,
		ExcludeUserID: userID,
	}
	if len(parentEmails) > 0 || len(parentUserIDs) > 0 {
		boardingReq.Emails = parentEmails
		boardingReq.UserIDs = parentUserIDs
	} else {
		boardingReq.Roles = []string{"parent", "school_admin", "admin"}
	}
	dispatchCampusPushAsync(tenantID, boardingReq)

	boarded, droppedOff, absent := recountTripBoarding(tenantID, input.TripID)
	_, _ = db.DB.Exec(`
		UPDATE campus_transport_trips
		SET boarded_count = ?, dropped_off_count = ?, absent_count = ?, updated_at = ?
		WHERE id = ? AND tenant_id = ?
	`, boarded, droppedOff, absent, now, input.TripID, tenantID)

	JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"event": map[string]interface{}{
			"id":               eventID,
			"trip_id":          input.TripID,
			"route_id":         input.RouteID,
			"student_id":       input.StudentID,
			"student_name":     input.StudentName,
			"pickup_stop":      input.PickupStop,
			"event_type":       eventType,
			"recorded_by_role": crewRole,
			"recorded_at":      now.Format(time.RFC3339),
		},
		"trip_counts": map[string]int{
			"boarded_count":     boarded,
			"dropped_off_count": droppedOff,
			"absent_count":      absent,
		},
	})
}

func fetchRouteRidersWithStatus(tenantID, routeID, tripID string) []map[string]interface{} {
	statuses := loadTripRiderStatuses(tenantID, tripID)
	rows, err := db.DB.Query(`
		SELECT id, student_id, student_name, COALESCE(admission_number,''), COALESCE(class_arm_name,''),
		       pickup_stop, COALESCE(morning_pickup_time,'06:45 AM'), COALESCE(afternoon_dropoff_time,'03:45 PM'),
		       COALESCE(parent_phone,''), COALESCE(fee_status,'CLEARED')
		FROM campus_transport_riders
		WHERE tenant_id = ? AND route_id = ? AND status = 'ACTIVE'
		ORDER BY morning_pickup_time ASC, student_name ASC
	`, tenantID, routeID)
	if err != nil {
		return []map[string]interface{}{}
	}
	defer rows.Close()

	riders := []map[string]interface{}{}
	for rows.Next() {
		var id, sid, sName, admNo, armName, stop, morn, aft, pPhone, fee string
		if err := rows.Scan(&id, &sid, &sName, &admNo, &armName, &stop, &morn, &aft, &pPhone, &fee); err == nil {
			bStatus := "PENDING"
			bTime := ""
			if st, ok := statuses[sid]; ok {
				bStatus = st.eventType
				bTime = st.recordedAt.Format(time.RFC3339)
			}
			riders = append(riders, map[string]interface{}{
				"id":                     id,
				"student_id":             sid,
				"student_name":           sName,
				"admission_number":       admNo,
				"class_arm_name":         armName,
				"pickup_stop":            stop,
				"morning_pickup_time":    morn,
				"afternoon_dropoff_time": aft,
				"parent_phone":           pPhone,
				"fee_status":             fee,
				"boarding_status":        bStatus,
				"boarding_time":          bTime,
			})
		}
	}
	return riders
}

// HandleCampusTransportLive returns live bus status, coordinates (only while IN_PROGRESS), and ward/rider boarding state.
func HandleCampusTransportLive(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}
	seedTenantTransportIfEmpty(tenantID)
	ensureTransportLiveSchema()

	roles := middleware.GetUserRoles(r)
	roleLabel := formatRoleLabel(roles)
	isCrew := middleware.IsTransportCrewRole(roles)
	isAdmin := middleware.IsPrincipalOrAdminRole(roles)
	userEmail := middleware.GetUserEmail(r)

	filterRouteID := strings.TrimSpace(r.URL.Query().Get("route_id"))
	filterStudentID := strings.TrimSpace(r.URL.Query().Get("student_id"))

	// Resolve linked ward student IDs for parents (best-effort via campus_parents/wards).
	matchedStudentIDs := make(map[string]bool)
	if filterStudentID != "" {
		matchedStudentIDs[filterStudentID] = true
	}
	if !isCrew && !isAdmin && len(matchedStudentIDs) == 0 && userEmail != "" {
		wRows, err := db.DB.Query(`
			SELECT pw.student_id
			FROM campus_parent_wards pw
			JOIN campus_parents p ON p.id = pw.parent_id
			WHERE pw.tenant_id = ? AND LOWER(COALESCE(p.email,'')) = ?
		`, tenantID, userEmail)
		if err == nil {
			for wRows.Next() {
				var sid string
				if err := wRows.Scan(&sid); err == nil && sid != "" {
					matchedStudentIDs[sid] = true
				}
			}
			wRows.Close()
		}
	}

	// Build route query.
	query := `
		SELECT id, route_name, COALESCE(bus_number,''), driver_name, COALESCE(driver_phone,''),
		       COALESCE(driver_user_id,''), COALESCE(assistant_driver_name,''), COALESCE(assistant_driver_phone,''),
		       COALESCE(assistant_driver_user_id,''), COALESCE(attendant_name,''),
		       COALESCE(capacity,30), COALESCE(assigned_students,0), COALESCE(stops_summary,''), COALESCE(stops_json,'[]'),
		       COALESCE(morning_departure,'06:45 AM'), COALESCE(afternoon_return,'03:30 PM'),
		       COALESCE(school_lat,6.5355), COALESCE(school_lng,3.3890),
		       COALESCE(gps_status,'PARKED_ON_CAMPUS'), COALESCE(status,'ACTIVE')
		FROM campus_transport_routes
		WHERE tenant_id = ?
	`
	args := []interface{}{tenantID}
	if filterRouteID != "" {
		query += " AND id = ?"
		args = append(args, filterRouteID)
	}
	query += " ORDER BY route_name ASC"

	rows, err := db.DB.Query(query, args...)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, fmt.Sprintf("Failed to load transport routes: %v", err))
		return
	}
	defer rows.Close()

	type routeRow struct {
		id, name, bus, dName, dPhone, dUID, aName, aPhone, aUID, attName, stops, stopsJSON, morn, aft, gps, st string
		cap, assigned                                                                                           int
		sLat, sLng                                                                                              float64
	}
	var allRoutes []routeRow
	for rows.Next() {
		var rr routeRow
		if err := rows.Scan(
			&rr.id, &rr.name, &rr.bus, &rr.dName, &rr.dPhone, &rr.dUID,
			&rr.aName, &rr.aPhone, &rr.aUID, &rr.attName,
			&rr.cap, &rr.assigned, &rr.stops, &rr.stopsJSON, &rr.morn, &rr.aft,
			&rr.sLat, &rr.sLng, &rr.gps, &rr.st,
		); err == nil {
			if rr.sLat == 0 {
				rr.sLat = transportDefaultSchoolLat
			}
			if rr.sLng == 0 {
				rr.sLng = transportDefaultSchoolLng
			}
			allRoutes = append(allRoutes, rr)
		}
	}

	// Load active trips keyed by route_id.
	type activeTrip struct {
		id, direction, startedByName, startedByRole string
		startedAt                                   time.Time
		lastPingAt                                  sql.NullTime
		lastLat, lastLng, lastSpeed, lastHeading    sql.NullFloat64
		boarded, droppedOff, absent, totalRiders    int
	}
	activeByRoute := make(map[string]activeTrip)
	tRows, err := db.DB.Query(`
		SELECT id, route_id, direction, COALESCE(started_by_name,''), COALESCE(started_by_role,'driver'),
		       started_at, last_ping_at, last_lat, last_lng, last_speed_kmh, last_heading,
		       boarded_count, dropped_off_count, absent_count, total_riders
		FROM campus_transport_trips
		WHERE tenant_id = ? AND status = 'IN_PROGRESS'
		ORDER BY started_at DESC
	`, tenantID)
	if err == nil {
		for tRows.Next() {
			var rID string
			var at activeTrip
			if err := tRows.Scan(
				&at.id, &rID, &at.direction, &at.startedByName, &at.startedByRole,
				&at.startedAt, &at.lastPingAt, &at.lastLat, &at.lastLng, &at.lastSpeed, &at.lastHeading,
				&at.boarded, &at.droppedOff, &at.absent, &at.totalRiders,
			); err == nil {
				if _, exists := activeByRoute[rID]; !exists {
					activeByRoute[rID] = at
				}
			}
		}
		tRows.Close()
	}

	var matchedResults []map[string]interface{}
	var otherResults []map[string]interface{}
	activeTripsCount := 0

	for _, rr := range allRoutes {
		item := map[string]interface{}{
			"id":                     rr.id,
			"route_id":               rr.id,
			"route_name":             rr.name,
			"name":                   rr.name,
			"bus_number":             rr.bus,
			"driver_name":            rr.dName,
			"driver_phone":           rr.dPhone,
			"assistant_driver_name":  rr.aName,
			"assistant_driver_phone": rr.aPhone,
			"attendant_name":         rr.attName,
			"capacity":               rr.cap,
			"assigned_students":      rr.assigned,
			"stops_summary":          rr.stops,
			"morning_departure":      rr.morn,
			"afternoon_return":       rr.aft,
			"school_lat":             rr.sLat,
			"school_lng":             rr.sLng,
			"gps_status":             rr.gps,
			"status":                 "PARKED",
			"is_live":                false,
			"signal_state":           "OFFLINE",
			"ward_matched":           false,
		}

		var tripID string
		if at, ok := activeByRoute[rr.id]; ok {
			activeTripsCount++
			tripID = at.id
			item["is_live"] = true
			item["trip_id"] = at.id
			item["direction"] = at.direction
			item["started_at"] = at.startedAt.Format(time.RFC3339)
			item["started_by_name"] = at.startedByName
			item["started_by_role"] = at.startedByRole
			item["boarded_count"] = at.boarded
			item["dropped_off_count"] = at.droppedOff
			item["absent_count"] = at.absent
			item["total_riders"] = at.totalRiders
			item["status"] = "EN_ROUTE"

			// Merge Redis hot telemetry first, then fall back to DB snapshot if recent.
			if tel, ok := getLiveTelemetry(r.Context(), tenantID, rr.id); ok && tel.TripID == at.id {
				ts, _ := time.Parse(time.RFC3339, tel.UpdatedAt)
				sigState, ageSec := computeSignalState(ts)
				distKm := haversineKm(tel.Lat, tel.Lng, rr.sLat, rr.sLng)
				etaMins := estimateETAMinutes(distKm, tel.SpeedKmh)
				item["lat"] = tel.Lat
				item["lng"] = tel.Lng
				item["heading"] = tel.Heading
				item["speed_kmh"] = tel.SpeedKmh
				item["accuracy_m"] = tel.AccuracyM
				item["updated_at"] = tel.UpdatedAt
				item["signal_state"] = sigState
				item["last_ping_ago_sec"] = ageSec
				item["distance_to_school_km"] = distKm
				item["eta_minutes"] = etaMins
				item["eta"] = fmt.Sprintf("%d min", etaMins)
			} else if at.lastLat.Valid && at.lastLng.Valid && at.lastPingAt.Valid {
				sigState, ageSec := computeSignalState(at.lastPingAt.Time)
				distKm := haversineKm(at.lastLat.Float64, at.lastLng.Float64, rr.sLat, rr.sLng)
				etaMins := estimateETAMinutes(distKm, at.lastSpeed.Float64)
				item["lat"] = at.lastLat.Float64
				item["lng"] = at.lastLng.Float64
				item["heading"] = at.lastHeading.Float64
				item["speed_kmh"] = at.lastSpeed.Float64
				item["updated_at"] = at.lastPingAt.Time.Format(time.RFC3339)
				item["signal_state"] = sigState
				item["last_ping_ago_sec"] = ageSec
				item["distance_to_school_km"] = distKm
				item["eta_minutes"] = etaMins
				item["eta"] = fmt.Sprintf("%d min", etaMins)
			} else {
				item["signal_state"] = "AWAITING_GPS"
				item["eta"] = rr.morn
			}
		} else {
			item["eta"] = rr.morn
		}

		busLat, _ := item["lat"].(float64)
		busLng, _ := item["lng"].(float64)
		busSpeed, _ := item["speed_kmh"].(float64)
		dirStr, _ := item["direction"].(string)
		isLiveBool := item["is_live"] == true
		routeStops := resolveRouteStops(rr.stopsJSON, rr.stops, rr.sLat, rr.sLng)
		liveStops := computeLiveStopETAs(routeStops, busLat, busLng, busSpeed, dirStr, isLiveBool)
		item["stops"] = liveStops

		// Attach full manifest for crew/admin; ward status for parent/student.
		if isCrew || isAdmin {
			item["riders"] = fetchRouteRidersWithStatus(tenantID, rr.id, tripID)
			matchedResults = append(matchedResults, item)
			continue
		}

		if len(matchedStudentIDs) > 0 {
			riders := fetchRouteRidersWithStatus(tenantID, rr.id, tripID)
			var wardRiders []map[string]interface{}
			for _, rd := range riders {
				if sid, ok := rd["student_id"].(string); ok && matchedStudentIDs[sid] {
					if matchedStop, okStop := matchStopForRider(fmt.Sprintf("%v", rd["pickup_stop"]), liveStops); okStop {
						rd["stop_eta"] = matchedStop.ETA
						rd["stop_status"] = matchedStop.Status
						if item["ward_stop_name"] == nil {
							item["ward_stop_name"] = matchedStop.Name
							item["ward_stop_eta"] = matchedStop.ETA
						}
					}
					wardRiders = append(wardRiders, rd)
				}
			}
			if len(wardRiders) > 0 {
				item["ward_matched"] = true
				item["ward_boarding"] = wardRiders
				matchedResults = append(matchedResults, item)
				continue
			}
		}
		otherResults = append(otherResults, item)
	}

	routesOut := matchedResults
	if len(routesOut) == 0 {
		routesOut = otherResults
	}
	if routesOut == nil {
		routesOut = []map[string]interface{}{}
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"routes":             routesOut,
		"active_trips_count": activeTripsCount,
		"role":               roleLabel,
	})
}

// HandleCampusTransportActivity provides Principal / School Admin fleet oversight and Driver trip log.
func HandleCampusTransportActivity(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		JSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	tenantID := resolveHandlerTenantID(r)
	if tenantID == "" {
		JSONError(w, http.StatusBadRequest, "Tenant context required")
		return
	}

	roles := middleware.GetUserRoles(r)
	if !middleware.IsPrincipalOrAdminRole(roles) && !middleware.IsTransportCrewRole(roles) {
		JSONError(w, http.StatusForbidden, "Forbidden: Principal, School Admin, or Transport Crew role required")
		return
	}

	seedTenantTransportIfEmpty(tenantID)
	ensureTransportLiveSchema()

	dateStr := strings.TrimSpace(r.URL.Query().Get("date"))
	if dateStr == "" {
		dateStr = time.Now().UTC().Format("2006-01-02")
	}
	filterRouteID := strings.TrimSpace(r.URL.Query().Get("route_id"))
	limit := 30
	if lRaw := strings.TrimSpace(r.URL.Query().Get("limit")); lRaw != "" {
		if parsed, err := strconv.Atoi(lRaw); err == nil && parsed > 0 && parsed <= 100 {
			limit = parsed
		}
	}

	// Summary counts from routes & riders.
	var totalRoutes, totalRiders int
	_ = db.DB.QueryRow(`SELECT COUNT(*) FROM campus_transport_routes WHERE tenant_id = ?`, tenantID).Scan(&totalRoutes)
	_ = db.DB.QueryRow(`SELECT COUNT(*) FROM campus_transport_riders WHERE tenant_id = ? AND status = 'ACTIVE'`, tenantID).Scan(&totalRiders)

	// Load route metadata map for enriching trips.
	type rMeta struct {
		driverName, driverPhone, asstName, asstPhone string
		schoolLat, schoolLng                         float64
	}
	routeMeta := make(map[string]rMeta)
	rmRows, err := db.DB.Query(`
		SELECT id, COALESCE(driver_name,''), COALESCE(driver_phone,''), COALESCE(assistant_driver_name,''), COALESCE(assistant_driver_phone,''),
		       COALESCE(school_lat,6.5355), COALESCE(school_lng,3.3890)
		FROM campus_transport_routes WHERE tenant_id = ?
	`, tenantID)
	if err == nil {
		for rmRows.Next() {
			var rid string
			var rm rMeta
			if err := rmRows.Scan(&rid, &rm.driverName, &rm.driverPhone, &rm.asstName, &rm.asstPhone, &rm.schoolLat, &rm.schoolLng); err == nil {
				if rm.schoolLat == 0 {
					rm.schoolLat = transportDefaultSchoolLat
				}
				if rm.schoolLng == 0 {
					rm.schoolLng = transportDefaultSchoolLng
				}
				routeMeta[rid] = rm
			}
		}
		rmRows.Close()
	}

	// Fetch recent & active trips.
	tQuery := `
		SELECT id, route_id, route_name, COALESCE(bus_number,''), direction, status,
		       started_by_user_id, COALESCE(started_by_name,''), COALESCE(started_by_role,'driver'),
		       started_at, ended_at, last_ping_at, last_lat, last_lng, last_speed_kmh, last_heading,
		       pings_count, boarded_count, dropped_off_count, absent_count, total_riders
		FROM campus_transport_trips
		WHERE tenant_id = ?
	`
	tArgs := []interface{}{tenantID}
	if filterRouteID != "" {
		tQuery += " AND route_id = ?"
		tArgs = append(tArgs, filterRouteID)
	}
	tQuery += " ORDER BY started_at DESC LIMIT ?"
	tArgs = append(tArgs, limit)

	activeTrips := []map[string]interface{}{}
	recentTrips := []map[string]interface{}{}
	completedToday := 0
	boardedToday := 0
	droppedOffToday := 0
	absentToday := 0
	staleSignalCount := 0

	tRows, err := db.DB.Query(tQuery, tArgs...)
	if err == nil {
		for tRows.Next() {
			var id, rID, rName, bus, dir, st, sUID, sName, sRole string
			var startedAt time.Time
			var endedAt, lastPingAt sql.NullTime
			var lastLat, lastLng, lastSpeed, lastHeading sql.NullFloat64
			var pings, boarded, droppedOff, absent, totalR int
			if err := tRows.Scan(
				&id, &rID, &rName, &bus, &dir, &st, &sUID, &sName, &sRole,
				&startedAt, &endedAt, &lastPingAt, &lastLat, &lastLng, &lastSpeed, &lastHeading,
				&pings, &boarded, &droppedOff, &absent, &totalR,
			); err != nil {
				continue
			}

			rm := routeMeta[rID]
			if rm.schoolLat == 0 {
				rm.schoolLat = transportDefaultSchoolLat
			}
			if rm.schoolLng == 0 {
				rm.schoolLng = transportDefaultSchoolLng
			}

			durationMins := 0
			if endedAt.Valid {
				durationMins = int(math.Round(endedAt.Time.Sub(startedAt).Minutes()))
			} else {
				durationMins = int(math.Round(time.Since(startedAt).Minutes()))
			}
			if durationMins < 0 {
				durationMins = 0
			}

			tripObj := map[string]interface{}{
				"id":                    id,
				"route_id":              rID,
				"route_name":            rName,
				"bus_number":            bus,
				"direction":             dir,
				"status":                st,
				"started_by_name":       sName,
				"started_by_role":       sRole,
				"driver_name":           rm.driverName,
				"driver_phone":          rm.driverPhone,
				"assistant_driver_name": rm.asstName,
				"school_lat":            rm.schoolLat,
				"school_lng":            rm.schoolLng,
				"started_at":            startedAt.Format(time.RFC3339),
				"duration_minutes":      durationMins,
				"pings_count":           pings,
				"boarded_count":         boarded,
				"dropped_off_count":     droppedOff,
				"absent_count":          absent,
				"total_riders":          totalR,
			}
			if endedAt.Valid {
				tripObj["ended_at"] = endedAt.Time.Format(time.RFC3339)
			}

			if startedAt.UTC().Format("2006-01-02") == dateStr {
				if st == "COMPLETED" {
					completedToday++
				}
				boardedToday += boarded
				droppedOffToday += droppedOff
				absentToday += absent
			}

			if st == "IN_PROGRESS" {
				if tel, ok := getLiveTelemetry(r.Context(), tenantID, rID); ok && tel.TripID == id {
					ts, _ := time.Parse(time.RFC3339, tel.UpdatedAt)
					sigState, ageSec := computeSignalState(ts)
					distKm := haversineKm(tel.Lat, tel.Lng, rm.schoolLat, rm.schoolLng)
					etaMins := estimateETAMinutes(distKm, tel.SpeedKmh)
					tripObj["lat"] = tel.Lat
					tripObj["lng"] = tel.Lng
					tripObj["heading"] = tel.Heading
					tripObj["speed_kmh"] = tel.SpeedKmh
					tripObj["updated_at"] = tel.UpdatedAt
					tripObj["signal_state"] = sigState
					tripObj["last_ping_ago_sec"] = ageSec
					tripObj["distance_to_school_km"] = distKm
					tripObj["eta_minutes"] = etaMins
					if sigState == "STALE" {
						staleSignalCount++
					}
				} else if lastLat.Valid && lastLng.Valid && lastPingAt.Valid {
					sigState, ageSec := computeSignalState(lastPingAt.Time)
					distKm := haversineKm(lastLat.Float64, lastLng.Float64, rm.schoolLat, rm.schoolLng)
					etaMins := estimateETAMinutes(distKm, lastSpeed.Float64)
					tripObj["lat"] = lastLat.Float64
					tripObj["lng"] = lastLng.Float64
					tripObj["heading"] = lastHeading.Float64
					tripObj["speed_kmh"] = lastSpeed.Float64
					tripObj["updated_at"] = lastPingAt.Time.Format(time.RFC3339)
					tripObj["signal_state"] = sigState
					tripObj["last_ping_ago_sec"] = ageSec
					tripObj["distance_to_school_km"] = distKm
					tripObj["eta_minutes"] = etaMins
					if sigState == "STALE" {
						staleSignalCount++
					}
				} else {
					tripObj["signal_state"] = "AWAITING_GPS"
					staleSignalCount++
				}
				activeTrips = append(activeTrips, tripObj)
			}
			recentTrips = append(recentTrips, tripObj)
		}
		tRows.Close()
	}

	// Recent boarding events feed.
	boardingEvents := []map[string]interface{}{}
	bRows, err := db.DB.Query(`
		SELECT e.id, e.trip_id, e.route_id, COALESCE(t.route_name, ''), e.student_id, e.student_name,
		       COALESCE(e.pickup_stop, ''), e.event_type, COALESCE(e.recorded_by_role, 'driver'), e.recorded_at
		FROM campus_transport_boarding_events e
		LEFT JOIN campus_transport_trips t ON t.id = e.trip_id
		WHERE e.tenant_id = ?
		ORDER BY e.recorded_at DESC
		LIMIT 40
	`, tenantID)
	if err == nil {
		for bRows.Next() {
			var id, tID, rID, rName, sID, sName, stop, evType, role string
			var ts time.Time
			if err := bRows.Scan(&id, &tID, &rID, &rName, &sID, &sName, &stop, &evType, &role, &ts); err == nil {
				boardingEvents = append(boardingEvents, map[string]interface{}{
					"id":               id,
					"trip_id":          tID,
					"route_id":         rID,
					"route_name":       rName,
					"student_id":       sID,
					"student_name":     sName,
					"pickup_stop":      stop,
					"event_type":       evType,
					"recorded_by_role": role,
					"recorded_at":      ts.Format(time.RFC3339),
				})
			}
		}
		bRows.Close()
	}

	JSONResponse(w, http.StatusOK, map[string]interface{}{
		"summary": map[string]interface{}{
			"active_trips_count":    len(activeTrips),
			"completed_today_count": completedToday,
			"total_routes_count":    totalRoutes,
			"total_riders_enrolled": totalRiders,
			"boarded_today":         boardedToday,
			"dropped_off_today":     droppedOffToday,
			"absent_today":          absentToday,
			"stale_signal_count":    staleSignalCount,
		},
		"active_trips":           activeTrips,
		"recent_trips":           recentTrips,
		"recent_boarding_events": boardingEvents,
	})
}
