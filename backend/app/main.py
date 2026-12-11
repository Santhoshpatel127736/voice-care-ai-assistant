
import os
import tempfile
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from groq import Groq
from faster_whisper import WhisperModel

# Load environment variables from backend/.env
ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ENV_PATH)

app = FastAPI(title="VoiceCare API")

# Allow the React frontend to communicate with FastAPI.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Speech recognition model
whisper_model = None


@app.get("/")
def home():
    return {"message": "VoiceCare API is running"}


@app.get("/health")
def health():
    return {"status": "healthy"}


def get_whisper_model():
    global whisper_model

    if whisper_model is None:
        whisper_model = WhisperModel(
            "base",
            device="cpu",
            compute_type="int8"
        )

    return whisper_model


@app.post("/api/transcribe")
def transcribe_audio(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("audio/"):
        raise HTTPException(
            status_code=400,
            detail="Please upload an audio file."
        )

    temp_path = None

    try:
        audio_data = file.file.read()

        if not audio_data:
            raise HTTPException(
                status_code=400,
                detail="The audio recording is empty."
            )

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=".webm"
        ) as temp_file:
            temp_file.write(audio_data)
            temp_path = temp_file.name

        model = get_whisper_model()

        segments, info = model.transcribe(
            temp_path,
            beam_size=5
        )

        transcript = " ".join(
            segment.text.strip() for segment in segments
        ).strip()

        return {
            "text": transcript,
            "language": info.language
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Transcription failed: {str(error)}"
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


# Groq AI client
def get_groq_client():
    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="Groq API key is missing. Check backend/.env."
        )

    return Groq(api_key=api_key)


# Request format for the AI chat endpoint
class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


@app.post("/api/chat")
def chat_with_ai(request: ChatRequest):
    message = request.message.strip()

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Please enter a message."
        )

    try:
        client = get_groq_client()

        completion = client.chat.completions.create(
            model="openai/gpt-oss-20b",
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are VoiceCare, a friendly healthcare "
                        "administrative assistant. Help users with "
                        "general healthcare information, appointment "
                        "questions, and navigating healthcare services. "
                        "Use simple, clear language. You are not a doctor. "
                        "Do not diagnose conditions, prescribe medicines, "
                        "or recommend treatment. For medical concerns, "
                        "encourage the user to contact a qualified "
                        "healthcare professional. For emergencies, "
                        "advise contacting local emergency services. "
                        "Never pretend to access patient records or "
                        "appointments unless a connected tool provides "
                        "that information."
                    )
                },
                {
                    "role": "user",
                    "content": message
                }
            ],
            temperature=0.3,
            max_tokens=500
        )

        reply = completion.choices[0].message.content

        return {
            "reply": reply,
            "model": "openai/gpt-oss-20b"
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=f"AI response failed: {str(error)}"
        )
