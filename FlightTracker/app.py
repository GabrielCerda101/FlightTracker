from flask import Flask, render_template, jsonify, request, session
import sqlite3
from pathlib import Path
from functools import wraps
import os
from dotenv import load_dotenv
from userdata import init_user_db, create_user, authenticate_user

load_dotenv()

app = Flask(__name__)
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'dev-secret-key-change-in-production')
FLIGHTS_DB = Path(__file__).with_name("flights.db")
AIRPORTS_DB = Path(__file__).with_name("airports.db")

# Initialize user database on startup
init_user_db()

# ----------------------------
# Frontend
# ----------------------------
@app.route("/")
def index():
    return render_template("index.html")

# ----------------------------
# Authentication Routes
# ----------------------------
def login_required(f):
    """Decorator to protect routes that require authentication"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({"error": "Authentication required"}), 401
        return f(*args, **kwargs)
    return decorated_function

@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json()
    username = data.get("username")
    password = data.get("password")
    
    if not username or not password:
        return jsonify({"error": "Username and password required"}), 400
    
    try:
        user_id = create_user(username, password)
        session['user_id'] = user_id
        session['username'] = username
        return jsonify({"message": "User created successfully", "username": username}), 201
    except ValueError as e:
        return jsonify({"error": str(e)}), 409

@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json()
    username = data.get("username")
    password = data.get("password")
    
    if not username or not password:
        return jsonify({"error": "Username and password required"}), 400
    
    user = authenticate_user(username, password)
    if user:
        session['user_id'] = user['id']
        session['username'] = user['username']
        return jsonify({"message": "Login successful", "username": user['username']}), 200
    else:
        return jsonify({"error": "Invalid credentials"}), 401

@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully"}), 200

@app.route("/api/current-user", methods=["GET"])
def current_user():
    if 'user_id' in session:
        return jsonify({
            "authenticated": True,
            "user_id": session['user_id'],
            "username": session['username']
        }), 200
    else:
        return jsonify({"authenticated": False}), 200

# ----------------------------
# API Endpoints
# ----------------------------
@app.route("/flights")
def get_flights():
    with sqlite3.connect(FLIGHTS_DB) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute("SELECT * FROM flights").fetchall()
        return jsonify([dict(row) for row in rows])

@app.route("/airports")
def get_airports():
    with sqlite3.connect(AIRPORTS_DB) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute("SELECT * FROM airports").fetchall()
        return jsonify([dict(row) for row in rows])

# ----------------------------
# Run Flask
# ----------------------------
if __name__ == "__main__":
    app.run(debug=True)
