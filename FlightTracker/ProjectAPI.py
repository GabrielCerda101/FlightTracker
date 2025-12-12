import sqlite3
from pathlib import Path
import requests
import os
from dotenv import load_dotenv

load_dotenv()

API_KEY = os.getenv("API_KEY")
API_NINJAS_KEY = os.getenv("API_NINJAS_KEY")

FLIGHTS_DB = Path(__file__).with_name("flights.db")
AIRPORTS_DB = Path(__file__).with_name("airports.db")


supa_url = "https://mtgiqjyczwbnszywohqq.supabase.co"
supa_key = os.getenv("SUPABASE_KEY")





# -------------------------------
# Flight Database
# -------------------------------
def init_flight_db():
    with sqlite3.connect(FLIGHTS_DB) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS flights (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                flight_number TEXT,
                flight_status TEXT,
                airline_name TEXT,
                aircraft_registration TEXT,
                departure_airport TEXT,
                departure_iata TEXT,
                departure_gate TEXT,
                departure_scheduled TEXT,
                departure_actual TEXT,
                arrival_airport TEXT,
                arrival_iata TEXT,
                arrival_gate TEXT,
                arrival_scheduled TEXT,
                arrival_actual TEXT,
                latitude REAL,
                longitude REAL,
                altitude REAL,
                direction REAL,
                speed_horizontal REAL,
                speed_vertical REAL,
                is_ground TEXT,
                last_updated TEXT
            );
        """)

def extract_flight_info(f):
    return {
        "flight_number": f["flight"]["number"],
        "flight_status": f["flight_status"],
        "airline_name": f["airline"]["name"],
        "aircraft_registration": (f.get("aircraft") or {}).get("registration"),
        "departure_airport": (f.get("departure") or {}).get("airport"),
        "departure_iata": (f.get("departure") or {}).get("iata"),
        "departure_gate": (f.get("departure") or {}).get("gate"),
        "departure_scheduled": (f.get("departure") or {}).get("scheduled"),
        "departure_actual": (f.get("departure") or {}).get("actual"),
        "arrival_airport": (f.get("arrival") or {}).get("airport"),
        "arrival_iata": (f.get("arrival") or {}).get("iata"),
        "arrival_gate": (f.get("arrival") or {}).get("gate"),
        "arrival_scheduled": (f.get("arrival") or {}).get("scheduled"),
        "arrival_actual": (f.get("arrival") or {}).get("actual"),
        "latitude": (f.get("live") or {}).get("latitude"),
        "longitude": (f.get("live") or {}).get("longitude"),
        "altitude": (f.get("live") or {}).get("altitude"),
        "direction": (f.get("live") or {}).get("direction"),
        "speed_horizontal": (f.get("live") or {}).get("speed_horizontal"),
        "speed_vertical": (f.get("live") or {}).get("speed_vertical"),
        "is_ground": (f.get("live") or {}).get("is_ground"),
        "last_updated": (f.get("live") or {}).get("updated")
    }

def fetch_and_store_flights():
    init_flight_db()

    url = f"https://api.aviationstack.com/v1/flights?access_key={API_KEY}"
    response = requests.get(url)

    if response.status_code != 200:
        print("API failed", response.status_code)
        return 0

    data = response.json().get("data", [])
    #print(data)
    if not data:
        print("No flights returned.")
        return 0

    inserted = 0
    with sqlite3.connect(FLIGHTS_DB) as conn:
        for f in data:
            info = extract_flight_info(f)
            conn.execute("""
                INSERT INTO flights (
                    flight_number, flight_status, airline_name,
                    aircraft_registration, departure_airport,
                    departure_iata, departure_gate, departure_scheduled,
                    departure_actual, arrival_airport, arrival_iata,
                    arrival_gate, arrival_scheduled, arrival_actual,
                    latitude, longitude, altitude, direction,
                    speed_horizontal, speed_vertical, is_ground, last_updated
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, tuple(info.values()))
            inserted += 1
        conn.commit()

    return inserted

# -------------------------------
# Airport Database
# -------------------------------
def init_airport_db():
    with sqlite3.connect(AIRPORTS_DB) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS airports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                iata TEXT UNIQUE,
                latitude REAL,
                longitude REAL
            );
        """)

def extract_unique_airports():
    with sqlite3.connect(FLIGHTS_DB) as conn:
        conn.row_factory = sqlite3.Row
        return [
            dict(r) for r in conn.execute("""
                SELECT DISTINCT departure_airport AS airport, departure_iata AS iata
                FROM flights WHERE departure_iata IS NOT NULL
                UNION
                SELECT DISTINCT arrival_airport AS airport, arrival_iata AS iata
                FROM flights WHERE arrival_iata IS NOT NULL;
            """).fetchall()
        ]

def get_airport_coords(iata):
    url = f"https://api.api-ninjas.com/v1/airports?iata={iata}"
    headers = {"X-Api-Key": API_NINJAS_KEY}

    r = requests.get(url, headers=headers)
    if r.status_code != 200:
        return None

    data = r.json()
    if not data:
        return None

    return {
        "latitude": data[0]["latitude"],
        "longitude": data[0]["longitude"]
    }

def update_airports():
    init_airport_db()
    airports = extract_unique_airports()

    with sqlite3.connect(AIRPORTS_DB) as conn:
        for a in airports:
            if not a["iata"]:
                continue

            exists = conn.execute("SELECT id FROM airports WHERE iata=?", (a["iata"],)).fetchone()
            if exists:
                continue

            coords = get_airport_coords(a["iata"])
            if coords:
                conn.execute("""
                    INSERT INTO airports (name, iata, latitude, longitude)
                    VALUES (?, ?, ?, ?)
                """, (a["airport"], a["iata"], coords["latitude"], coords["longitude"]))
                conn.commit()

if __name__ == "__main__":
    inserted = fetch_and_store_flights()
    update_airports()
    print(f"Inserted {inserted} flights.")
