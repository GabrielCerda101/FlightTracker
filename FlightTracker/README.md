# Flight Tracker Website

A modern flight tracking web application that displays real-time flight data from an SQLite database.

## Features

- **Dashboard**: Overview statistics and recent flights
- **Map View**: Interactive map with flight markers and customizable display options
- **Flight List**: Searchable list of all flights
- **User Registration**: Create accounts with secure password hashing

## Setup Instructions

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Run the Flask Server

```bash
python app.py
```

The server will start on `http://localhost:5000`

### 3. Open the Website

Open `index.html` in your browser, or navigate to `http://localhost:5000` in your browser.

## File Structure

- `app.py` - Flask backend API server
- `index.html` - Main HTML structure
- `flight.css` - Styling
- `flighttracker.js` - JavaScript functionality
- `requirements.txt` - Python dependencies

## API Endpoints

- `GET /api/flights` - Get all flights from flights.db
- `POST /api/register` - Register a new user (stores in users.db)

## Notes

- Make sure `flights.db` and `users.db` are in the parent directory (same location as `ProjectAPI.py`)
- The map uses Leaflet.js with OpenStreetMap tiles
- Flight data is loaded from the SQLite database created by `ProjectAPI.py`

