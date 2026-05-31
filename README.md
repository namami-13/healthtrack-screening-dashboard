# HealthTrack

HealthTrack is a small patient screening web application built with Python, Flask, SQLite, HTML, CSS and JavaScript. It stores blood test records and generates educational screening remarks after each create or update action.

## Features

- Add, view, edit, search and delete patient records
- Validate email addresses, dates of birth and numeric blood test values
- Store records in a local SQLite database
- Generate screening remarks for glucose, haemoglobin and cholesterol values
- Call the official openFDA drug label API while generating remarks
- Continue working with a clear fallback message when the external API is temporarily unavailable

## Setup

1. Install Python 3.10 or newer.
2. Open a terminal in the project folder.
3. Create and activate a virtual environment.

```bash
python -m venv .venv
.venv\Scripts\activate
```

4. Install the dependency.

```bash
pip install -r requirements.txt
```

5. Start the application.

```bash
python app.py
```

6. Open `http://127.0.0.1:5000` in a browser.

## External API

The application calls the openFDA drug label API at `https://api.fda.gov/drug/label.json`. An API key is optional for a small demo. If needed, set an `OPENFDA_API_KEY` environment variable before starting the application.

## Important Note

The generated remarks are for an educational demo only. They are not a medical diagnosis and must not be used as a replacement for professional medical advice.
