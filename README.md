# VoiceCare – Real-Time Voice AI Healthcare Assistant

VoiceCare is an AI-powered healthcare assistant that allows users to communicate naturally using voice. It converts speech into text, generates AI-powered responses, and reads those responses aloud.

## Features

- **Speech-to-Text:** Converts spoken conversations into text using Faster-Whisper.
- **AI-Powered Responses:** Generates responses using the Groq API.
- **Text-to-Speech:** Reads AI responses aloud using the browser's SpeechSynthesis API.
- **Real-Time Interaction:** Combines voice input, transcription, and AI responses in one interface.
- **Responsive Interface:** Designed to work on desktop and mobile screens.
- **FastAPI Backend:** Provides API endpoints for transcription and AI chat.

## Screenshots

### VoiceCare Homepage

![VoiceCare Homepage](screenshots/01-VoiceCare-Homepage.png)

### Homepage – Alternate View

![VoiceCare Homepage Alternate](screenshots/02-VoiceCare-Homepage-Alternate.png)

### Speech-to-Text and Transcript

![Speech to Text](screenshots/03-Speech-to-Text-and-Transcript.png)

### AI Assistant Response and Voice Output

![AI Response](screenshots/04-AI-Assistant-Response-and-Voice-Output.png)

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, FastAPI |
| Speech Recognition | Faster-Whisper |
| AI Integration | Groq API |
| Voice Output | Browser SpeechSynthesis API |
| API Testing | Swagger UI |

## Project Structure

```text
VoiceCare/
├── backend/
│   └── app/
│       └── main.py
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   └── App.css
│   └── package.json
├── screenshots/
├── tests/
├── docs/
├── requirements.txt
└── README.md
```

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Santhoshpatel127736/voice-care-ai-assistant.git
cd voice-care-ai-assistant
```

### 2. Backend Setup

```bash
python -m venv venv
```

Activate the virtual environment on Windows:

```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` folder:

```env
GROQ_API_KEY=your_groq_api_key
```

Replace the placeholder with your own Groq API key. Never upload your API key to GitHub.

### 4. Start the Backend

Open a terminal in the project root:

```bash
cd backend
uvicorn app.main:app --reload
```

Backend API:

`http://127.0.0.1:8000`

Swagger documentation:

`http://127.0.0.1:8000/docs`

### 5. Start the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed in the terminal, usually:

`http://localhost:5173`

## How It Works

1. The user speaks into the VoiceCare interface.
2. Faster-Whisper converts the recorded audio into text.
3. The transcribed text is sent to the FastAPI backend.
4. The backend sends the message to the Groq-powered AI model.
5. The AI-generated response is displayed in the frontend.
6. Browser SpeechSynthesis reads the response aloud.

## Important Note

VoiceCare is an educational AI assistant prototype intended for general healthcare-related conversations. It does not provide medical diagnoses or prescriptions, and it does not connect to real hospital systems or book actual medical appointments. It is not a substitute for professional medical advice.

## Future Enhancements

- Conversation history
- Multilingual voice support
- Improved mobile experience
- Appointment scheduling integration
- Additional voice customization

## Author

**Santhosh Sriramula**

- GitHub: [Santhoshpatel127736](https://github.com/Santhoshpatel127736)
- LinkedIn: [Santhosh Sriramula](https://www.linkedin.com/in/santhosh-sriramula/)

---

*Built with React, FastAPI, Faster-Whisper, and Groq AI.*