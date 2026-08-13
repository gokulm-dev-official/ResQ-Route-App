# 🚑 ResQRoute

**Real-Time Ambulance Route & Vehicle Danger Alert System**

ResQRoute is a full-stack application that enables ambulance drivers to set destinations and share their live location, while nearby vehicle users receive directional danger alerts — helping them make way before the ambulance even becomes visible.

---

## ✨ Features

### Ambulance Dashboard
- 🗺️ **Live GPS tracking** on an OpenStreetMap + Leaflet map
- 🔍 **Destination search** with autocomplete (OpenRouteService geocoding)
- 📍 **Route calculation** with animated polyline visualization
- ▶️ **Journey lifecycle** — Create → Start → Stop with morphing controls
- 📡 **Real-time location broadcasting** via WebSocket (every 3 seconds)

### Vehicle Dashboard
- 🛡️ **"All Clear" status** when no ambulances are nearby
- ⚠️ **Danger alerts** — slide-up card with distance, edge glow, haptic vibration
- 📏 **Tabular distance readout** that updates in real-time without UI jitter
- 🚑 **Live ambulance markers** with smooth interpolated movement on the map
- 🔌 **WebSocket auto-reconnect** with visual connection status

### Design System
- 🎨 **Material 3 / Apple HIG** grade polish with "calm urgency" philosophy
- 🌊 **Splash screen** — 3-second animated brand moment
- 🔴 **Red reserved** for ambulance identity and danger alerts only
- ♿ **WCAG AA** — focus-visible outlines, aria-live, prefers-reduced-motion
- 📱 **Responsive** — mobile-first with desktop side panel layout

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────┐
│                 Frontend                     │
│       React + Vite + Leaflet + STOMP        │
│                                             │
│  ┌─────────────┐    ┌──────────────────┐   │
│  │  Ambulance   │    │    Vehicle        │   │
│  │  Dashboard   │    │    Dashboard      │   │
│  │  (GPS, Route │    │  (Alerts, Map,    │   │
│  │   Controls)  │    │   WS Subscribe)   │   │
│  └──────┬───────┘    └────────┬──────────┘   │
│         │                     │              │
└─────────┼─────────────────────┼──────────────┘
          │ REST + WS           │ REST + WS
┌─────────┼─────────────────────┼──────────────┐
│         ▼                     ▼              │
│  ┌─────────────┐    ┌──────────────────┐    │
│  │  Ambulance   │    │   Vehicle         │    │
│  │  Controller  │    │   Controller      │    │
│  └──────┬───────┘    └──────────────────┘    │
│         │                                     │
│  ┌──────▼────────────────────────────────┐   │
│  │         Alert Service (Engine)         │   │
│  │  • Broadcasts ambulance GPS            │   │
│  │  • Haversine distance check            │   │
│  │  • Directional ahead-on-route check    │   │
│  │  • Send/Update/Clear alerts via WS     │   │
│  └──────┬────────────────────────────────┘   │
│         │                                     │
│  ┌──────▼──────┐    ┌──────────────────┐    │
│  │   MySQL      │    │   WebSocket       │    │
│  │  (JPA/ORM)   │    │  (STOMP/SockJS)   │    │
│  └──────────────┘    └──────────────────┘    │
│                Backend                        │
│          Spring Boot 3.3 + JWT               │
└──────────────────────────────────────────────┘
```

### Alert Algorithm
1. Ambulance sends GPS update → `AlertService.processAmbulanceLocationUpdate()`
2. Broadcasts location to `/topic/ambulance/{id}`
3. For each vehicle with a known location:
   - Compute **Haversine distance**
   - Check if vehicle is **ahead on the route** (bearing + route-index based)
   - If ahead AND within **2 km** → send `ACTIVE` alert to `/topic/alerts/{vehicleId}`
   - If previously alerted but now behind or out of range → send `CLEARED` alert

> **Key insight:** Alerts are *directional*, not radius-based. A vehicle 1 km behind the ambulance on the same road does NOT get alerted. Only vehicles ahead on the ambulance's calculated route receive danger warnings.

---

## 🚀 Quick Start

### Prerequisites
- **Java 17+** (Java 21 recommended)
- **MySQL 8+** (or MariaDB)
- **Node.js 18+** and npm
- **OpenRouteService API key** — [get one free](https://openrouteservice.org/dev/#/signup)

### 1. Clone & Configure

```bash
git clone <repo-url>
cd ResQ-Route

# Copy environment template
cp .env.example .env
# Edit .env with your MySQL password, JWT secret, and ORS API key
```

### 2. Backend

```bash
cd backend

# The project includes a local Maven wrapper
# Configure your DB credentials in src/main/resources/application.properties
# or set environment variables from .env

./mvnw spring-boot:run
# (Windows: .\tools\apache-maven-3.9.8\bin\mvn.cmd spring-boot:run)
```

The API starts at `http://localhost:8080`.

### 3. Frontend

```bash
cd frontend

# Copy frontend env
cp .env.example .env
# Set VITE_ORS_API_KEY to your OpenRouteService key

npm install
npm run dev
```

The app opens at `http://localhost:5173` with auto-proxy to the backend.

### 4. Use

1. **Register** as an Ambulance user → redirected to Ambulance Dashboard
2. In a separate browser/tab, **Register** as a Vehicle user → redirected to Vehicle Dashboard
3. **Ambulance:** Search a destination → Calculate Route → Start Journey
4. **Vehicle:** See the ambulance approach on the map; receive danger alert when it's within 2 km ahead

---

## 📁 Project Structure

```
ResQ-Route/
├── backend/                          # Spring Boot API
│   └── src/main/java/com/resqroute/
│       ├── config/                   # Security, WebSocket config
│       ├── controller/               # Auth, Ambulance, Vehicle REST
│       ├── dto/                      # Request/Response DTOs
│       ├── entity/                   # JPA entities (User, Journey, Location, Alert)
│       ├── exception/                # Global error handling
│       ├── repository/               # Spring Data JPA repos
│       ├── security/                 # JWT filter, provider, user details
│       ├── service/                  # Auth, Journey, Location, Alert services
│       └── util/                     # GeoUtils (Haversine, bearing, route math)
│
├── frontend/                         # React + Vite SPA
│   └── src/
│       ├── components/               # UI components
│       │   ├── SplashScreen.jsx      # 3s animated brand moment
│       │   ├── LoginForm.jsx         # Auth: login card
│       │   ├── RegisterForm.jsx      # Auth: register with role toggle
│       │   ├── Navbar.jsx            # Top bar with status chip
│       │   ├── MapView.jsx           # Leaflet + OSM base map
│       │   ├── AmbulanceMarker.jsx   # Custom SVG marker + pulse ring
│       │   ├── VehicleMarker.jsx     # Custom SVG marker (blue)
│       │   ├── DestinationMarker.jsx # Dark destination pin
│       │   ├── RoutePolyline.jsx     # Animated route draw
│       │   ├── DestinationSearch.jsx # ORS geocoding autocomplete
│       │   ├── JourneyControls.jsx   # Start/Stop morphing button
│       │   ├── DangerAlert.jsx       # Alert card + edge glow
│       │   ├── DistanceDisplay.jsx   # Tabular km readout
│       │   └── LocationStatus.jsx    # GPS/WS status banners
│       ├── hooks/                    # Custom React hooks
│       │   ├── useGeolocation.js     # GPS watchPosition wrapper
│       │   └── useWebSocket.js       # STOMP/SockJS client
│       ├── pages/                    # Full page views
│       │   ├── AmbulanceDashboard.jsx
│       │   └── VehicleDashboard.jsx
│       ├── services/                 # API clients
│       │   ├── api.js                # Axios + JWT interceptors
│       │   └── authService.js        # Login/register/logout
│       └── design/                   # Design system
│           └── tokens.css            # Color, type, spacing tokens
│
├── .env.example                      # Root environment template
└── README.md                         # This file
```

---

## 🔐 API Endpoints

### Auth (Public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user (AMBULANCE or VEHICLE) |
| POST | `/api/auth/login` | Login → returns JWT |

### Ambulance (Requires AMBULANCE role)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ambulance/journey` | Create journey with route data |
| POST | `/api/ambulance/journey/start` | Start the pending journey |
| POST | `/api/ambulance/journey/stop` | Stop active journey + clear alerts |
| GET | `/api/ambulance/journey/current` | Get current journey |
| POST | `/api/ambulance/location` | Update GPS (triggers alert engine) |

### Vehicle (Requires VEHICLE role)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/vehicle/location` | Update GPS |
| GET | `/api/vehicle/alerts` | Get active danger alerts |

### WebSocket Topics
| Topic | Direction | Description |
|-------|-----------|-------------|
| `/topic/ambulance/{id}` | Server → Client | Ambulance location broadcasts |
| `/topic/alerts/{vehicleId}` | Server → Client | Danger alert pushes (ACTIVE/CLEARED) |

---

## 🛡️ Security

- **JWT-based** stateless authentication (no sessions)
- **Role-based** endpoint authorization (AMBULANCE / VEHICLE)
- **BCrypt** password hashing
- **Generic error messages** — login errors never reveal if email exists
- **No stack traces** leaked to clients (GlobalExceptionHandler)
- **CORS** configured via proxy (dev) and can be set for production

---

## 📋 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Spring Boot 3.3, Spring Security, Spring WebSocket |
| Database | MySQL 8+ with JPA/Hibernate |
| Auth | JWT (io.jsonwebtoken) |
| Frontend | React 19, Vite 8, React Router 7 |
| Maps | Leaflet + React-Leaflet + OpenStreetMap tiles |
| Geocoding/Routing | OpenRouteService API |
| WebSocket | STOMP over SockJS (@stomp/stompjs) |
| Styling | Tailwind CSS v4 + custom design tokens |
| Icons | Lucide React |

---

## 📄 License

This project is for educational and demonstration purposes.
