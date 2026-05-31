# HealthTrack

HealthTrack is a small patient screening web application built with Python, Flask, SQLite, HTML, CSS and JavaScript. It stores blood test records and generates educational screening remarks after each create or update action.

## Features

- Add, view, edit, search and delete patient records
- Validate email addresses, dates of birth and numeric blood test values
- Store records in a local SQLite database
- Generate screening remarks for glucose, haemoglobin and cholesterol values
- Call the official GROK API while generating remarks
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

The application uses the Groq AI API to generate intelligent health remarks based on patient blood test results (Glucose, Haemoglobin, and Cholesterol). The AI model analyzes the provided values and generates possible health risk assessments, explanations, and lifestyle recommendations for educational purposes.

To run the application, 
- create a `.env` file in the project root and configure your Groq API key:
 GROQ_API_KEY=your_api_key_here
- The application securely loads the API key from environment variables and does not store sensitive credentials in the source code.


## Important Note

The generated remarks are for an educational demo only. They are not a medical diagnosis and must not be used as a replacement for professional medical advice.
