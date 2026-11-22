import os
import requests
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
from datetime import datetime
import json
import time
import threading
from flask import Flask, jsonify
import mysql.connector
from mysql.connector import Error
from flask_cors import CORS

from risk_utils import (
    temperature_risk, 
    humidity_risk, 
    temperature_exposure, 
    temperature_exposure_v2,
    risk_infestation
)


# ===============================
# CONFIGURATION
# ===============================
DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "user": os.getenv("DB_USER"),
    "password": os.getenv("DB_PASSWORD"),
    "database": os.getenv("FLASK_DB_NAME", "pilmico1db"),
}

_missing = [k for k in ("DB_USER", "DB_PASSWORD") if not os.getenv(k)]
if _missing:
    raise RuntimeError(f"Missing required environment variables: {', '.join(_missing)} (set them in Backend/.env)")

SENSORS_FILE = "sensors.json"
SENSOR_POLL_INTERVAL = 5  # seconds

# ===============================
# FLASK APP
# ===============================
app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
from datetime import datetime

@app.route("/latest-sensors", methods=["GET"])
def latest_sensors():
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor(dictionary=True)

        # Fetch latest S01 and S02
        cursor.execute("""
            SELECT t.id, t.temp, t.hum, t.risk, t.timestamp
            FROM data_sensor t
            INNER JOIN (
                SELECT id, MAX(timestamp) as max_time
                FROM data_sensor
                WHERE id IN ('S01', 'S02', 'S03', 'S04')
                GROUP BY id
            ) AS latest
            ON t.id = latest.id AND t.timestamp = latest.max_time
        """)


        rows = cursor.fetchall()
        cursor.close()
        conn.close()

        return jsonify(rows)
    except Error as e:
        return jsonify({"error": str(e)}), 500


@app.route("/all-sensors", methods=["GET"])
def all_sensors():
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, temp, hum, timestamp
            FROM data_sensor
            WHERE id IN ('S01', 'S02', 'S03', 'S04')
            ORDER BY timestamp ASC
        """)
        rows = cursor.fetchall()
        cursor.close()
        conn.close()

        return jsonify(rows)
    except Error as e:
        return jsonify({"error": str(e)}), 500



# ===============================
# HELPER FUNCTIONS
# ===============================
def load_ha_config():
    ha_url = os.getenv("HA_URL")
    token = os.getenv("HA_TOKEN")
    if not ha_url or not token:
        print("Error loading HA config: HA_URL or HA_TOKEN missing in Backend/.env")
        return None, None
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }
    return ha_url.rstrip("/"), headers

def load_sensors(file_path=SENSORS_FILE):
    try:
        with open(file_path, "r") as file:
            return json.load(file)
    except Exception as e:
        print(f"Error loading sensor JSON: {e}")
        return {}

def get_sensor_state(entity_id, ha_url, headers):
    try:
        url = f"{ha_url}/api/states/{entity_id}"
        response = requests.get(url, headers=headers)
        if response.status_code == 200:
            data = response.json()
            return data["state"], data["last_updated"]
        else:
            print(f"Error fetching {entity_id}: {response.status_code}")
            return None, None
    except Exception as e:
        print(f"Exception fetching {entity_id}: {e}")
        return None, None

def format_ha_timestamp(ha_timestamp):
    try:
        dt = datetime.fromisoformat(ha_timestamp)
        local_dt = dt.astimezone()
        return local_dt.strftime("%Y-%m-%d %H:%M:%S")
    except Exception as e:
        return ha_timestamp

def save_to_db(sensor_data):
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        if conn.is_connected():
            cursor = conn.cursor()
            sql = """
            INSERT INTO data_sensor (id, temp, hum, risk, timestamp)
            VALUES (%s, %s, %s, %s, %s)
            """
            cursor.execute(sql, (
                sensor_data["id"],
                sensor_data["temp"],
                sensor_data["hum"],
                sensor_data["risk"],
                sensor_data["timestamp"]
            ))
            conn.commit()
            cursor.close()
            conn.close()
            print(f"✅ Data inserted successfully: {sensor_data}")
    except Error as e:
        print(f"❌ Error saving to DB: {e}")

# ===============================
# SENSOR POLLING LOOP
# ===============================
def sensor_loop():
    HA_URL, headers = load_ha_config()
    if not HA_URL or not headers:
        print("Home Assistant config not loaded. Exiting sensor loop.")
        return

    sensors = load_sensors()
    if not sensors:
        print("No sensors loaded. Exiting sensor loop.")
        return

    last_updated_times = {}
    last_fixed_time_print = {}

    temp_stack = []
    temp_stack.extend([0] * 96)

    temp_stack = {
    "S01": [],
    "S02": [],
    "S03": [],
    "S04": [],
    }
    temp_stack["S01"] = [0] * 4
    temp_stack["S02"] = [0] * 4
    temp_stack["S03"] = [0] * 4
    temp_stack["S04"] = [0] * 4

    temp_risk = {}
    hum_risk = {}
    temp_exp = {}
    risk_infest = {}

    while True:
        now = datetime.now()
        current_minute = now.minute
        current_hour = now.hour
        schedule_key = f"{current_hour}:{current_minute}"

        for name, entities in sensors.items():
            temp_id = entities["temperature"]
            hum_id = entities["humidity"]
            signal_level_id = entities["signal_level"]

            temp, temp_last_updated = get_sensor_state(temp_id, HA_URL, headers)
            hum, hum_last_updated = get_sensor_state(hum_id, HA_URL, headers)
            signal_level, signal_level_last_updated = get_sensor_state(signal_level_id, HA_URL, headers)

            if temp is None or hum is None:
                continue

            temp_updated = last_updated_times.get(temp_id) != temp_last_updated
            hum_updated = last_updated_times.get(hum_id) != hum_last_updated
            signal_level_updated = last_updated_times.get(signal_level_id) != signal_level_last_updated

            if name not in last_fixed_time_print:
                last_fixed_time_print[name] = ""

            if temp_updated or hum_updated or last_fixed_time_print[name] != schedule_key:
                print(f"\n=== {name} ===")
                print(f"{now.strftime('%Y-%m-%d %H:%M:%S')}")
                print(f"Temperature: {temp} °C (Last Updated: {format_ha_timestamp(temp_last_updated)})")
                print(f"Humidity   : {hum} % (Last Updated: {format_ha_timestamp(hum_last_updated)})")
                print(f"Signal Level: {signal_level}")


                temp_risk[name] = temperature_risk(float(temp))
                # temp_risk["S01"] = 56.0
                # temp_risk["S02"] = 23.0
                # temp_risk["S03"] = 45.0
                # temp_risk["S04"] = 34.0
                hum_risk[name] = humidity_risk(float(hum))
                
                temp_stack[name].append(float(temp))
                temp_stack[name].pop(0)
                temp_exp[name] = temperature_exposure_v2(temp_stack[name], length=96)
                risk_infest[name] = risk_infestation(temp_risk[name], hum_risk[name], temp_exp[name])

                # print("Temp: ", temp_stack)
                print("Risk Infestation: ", risk_infest)


                data_send = {
                    "id": name,
                    "temp": float(temp),
                    "hum": float(hum),
                    "risk": float(risk_infest[name]),  
                    "timestamp": now.strftime('%Y-%m-%d %H:%M:%S')
                }
                
                save_to_db(data_send)
                last_fixed_time_print[name] = schedule_key

            last_updated_times[temp_id] = temp_last_updated
            last_updated_times[hum_id] = hum_last_updated

        time.sleep(SENSOR_POLL_INTERVAL)


# ===============================
# MAIN
# ===============================
if __name__ == "__main__":
    # Run sensor loop in a separate thread
    sensor_thread = threading.Thread(target=sensor_loop, daemon=True)
    sensor_thread.start()

    # Run Flask app
    print("Flask server running on http://127.0.0.1:8080")
    app.run(port=8080)
