import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime
from groq import Groq
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request

load_dotenv()
app = Flask(__name__)
app.config["DATABASE"] = os.path.join(app.root_path, "patients.db")


def get_connection():
    connection = sqlite3.connect(app.config["DATABASE"])
    connection.row_factory = sqlite3.Row
    return connection


@contextmanager
def open_database():
    connection = get_connection()
    try:
        yield connection
        connection.commit()
    finally:
        connection.close()


def init_database():
    with open_database() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS patients (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                date_of_birth TEXT NOT NULL,
                email TEXT NOT NULL,
                glucose REAL NOT NULL,
                haemoglobin REAL NOT NULL,
                cholesterol REAL NOT NULL,
                remarks TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )


def patient_to_dict(patient):
    return dict(patient)


def validate_patient(data):
    errors = {}
    full_name = str(data.get("full_name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    date_of_birth = str(data.get("date_of_birth", "")).strip()

    if len(full_name) < 2:
        errors["full_name"] = "Enter the patient's full name."

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        errors["email"] = "Enter a valid email address."

    try:
        parsed_date = datetime.strptime(date_of_birth, "%Y-%m-%d").date()
        if parsed_date > date.today():
            errors["date_of_birth"] = "Date of birth cannot be in the future."
    except ValueError:
        errors["date_of_birth"] = "Enter a valid date of birth."

    limits = {
        "glucose": (0, 1000, "Glucose"),
        "haemoglobin": (0, 30, "Haemoglobin"),
        "cholesterol": (0, 1000, "Cholesterol"),
    }
    values = {}

    for field, (minimum, maximum, label) in limits.items():
        try:
            value = float(data.get(field, ""))
            if not minimum < value <= maximum:
                errors[field] = f"{label} must be between {minimum} and {maximum}."
            else:
                values[field] = value
        except (TypeError, ValueError):
            errors[field] = f"{label} must be numeric."

    if errors:
        return None, errors

    return {
        "full_name": full_name,
        "date_of_birth": date_of_birth,
        "email": email,
        **values,
    }, {}

def calculate_age(dob):
    birth_date = datetime.strptime(dob, "%Y-%m-%d").date()
    today = date.today()
    return today.year - birth_date.year - (
        (today.month, today.day) < (birth_date.month, birth_date.day)
    )


def generate_remarks(patient):
    try:
        api_key = os.getenv("GROQ_API_KEY")

        if not api_key:
            return "AI analysis unavailable: GROQ_API_KEY is missing from environment configurations."
        
        client = Groq(api_key=api_key)
        
        prompt = f"""
        Analyze these blood test values:

        Glucose: {patient['glucose']}
        Haemoglobin: {patient['haemoglobin']}
        Cholesterol: {patient['cholesterol']}

        Provide:
        - Possible health concerns
        - Brief explanation
        - Lifestyle recommendations

        Keep response under 60 words.
        Mention this is not a medical diagnosis.
        """

        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "user", "content": prompt}
            ]
        )

        return response.choices[0].message.content

    except Exception as e:
        return f"AI analysis unavailable: {str(e)}"


@app.get("/")
def index():
    return render_template("index.html", today=date.today().isoformat())


@app.get("/api/patients")
def get_patients():
    with open_database() as connection:
        patients = connection.execute(
            "SELECT * FROM patients ORDER BY updated_at DESC"
        ).fetchall()
    return jsonify([patient_to_dict(patient) for patient in patients])


@app.post("/api/patients")
def create_patient():
    patient, errors = validate_patient(request.get_json(silent=True) or {})
    if errors:
        return jsonify({"errors": errors}), 400

    now = datetime.now().isoformat(timespec="seconds")
    remarks = generate_remarks(patient)

    with open_database() as connection:
        cursor = connection.execute(
            """
            INSERT INTO patients (
                full_name, date_of_birth, email, glucose, haemoglobin,
                cholesterol, remarks, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                patient["full_name"],
                patient["date_of_birth"],
                patient["email"],
                patient["glucose"],
                patient["haemoglobin"],
                patient["cholesterol"],
                remarks,
                now,
                now,
            ),
        )
        saved_patient = connection.execute(
            "SELECT * FROM patients WHERE id = ?", (cursor.lastrowid,)
        ).fetchone()

    return jsonify(patient_to_dict(saved_patient)), 201


@app.put("/api/patients/<int:patient_id>")
def update_patient(patient_id):
    patient, errors = validate_patient(request.get_json(silent=True) or {})
    if errors:
        return jsonify({"errors": errors}), 400

    remarks = generate_remarks(patient)
    now = datetime.now().isoformat(timespec="seconds")

    with open_database() as connection:
        existing = connection.execute(
            "SELECT id FROM patients WHERE id = ?", (patient_id,)
        ).fetchone()
        if not existing:
            return jsonify({"error": "Patient record not found."}), 404

        connection.execute(
            """
            UPDATE patients
            SET full_name = ?, date_of_birth = ?, email = ?, glucose = ?,
                haemoglobin = ?, cholesterol = ?, remarks = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                patient["full_name"],
                patient["date_of_birth"],
                patient["email"],
                patient["glucose"],
                patient["haemoglobin"],
                patient["cholesterol"],
                remarks,
                now,
                patient_id,
            ),
        )
        saved_patient = connection.execute(
            "SELECT * FROM patients WHERE id = ?", (patient_id,)
        ).fetchone()

    return jsonify(patient_to_dict(saved_patient))


@app.delete("/api/patients/<int:patient_id>")
def delete_patient(patient_id):
    with open_database() as connection:
        cursor = connection.execute("DELETE FROM patients WHERE id = ?", (patient_id,))
        if cursor.rowcount == 0:
            return jsonify({"error": "Patient record not found."}), 404

    return "", 204


init_database()


if __name__ == "__main__":
    app.run()
