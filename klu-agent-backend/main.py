from fastapi import FastAPI, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional

from database import engine, Base, get_db
from models import User, Chat, Conversation
from auth import *
from rag import ask_rag

# =========================
# Initialize DB
# =========================
Base.metadata.create_all(bind=engine)

app = FastAPI()

# =========================
# CORS (Frontend Connection)
# =========================
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================
# Schemas
# =========================
class UserCreate(BaseModel):
    username: str
    password: str


class Question(BaseModel):
    question: str
    conversation_id: Optional[int] = None


# =========================
# Register
# =========================
@app.post("/register")
def register(user: UserCreate, db: Session = Depends(get_db)):

    existing_user = db.query(User).filter(User.username == user.username).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")

    hashed_pw = hash_password(user.password)

    db_user = User(username=user.username, hashed_password=hashed_pw)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    return {"message": "User registered successfully"}


# =========================
# Login
# =========================
@app.post("/login")
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    db_user = db.query(User).filter(User.username == form_data.username).first()

    if not db_user or not verify_password(form_data.password, db_user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token({"sub": db_user.username})

    return {
        "access_token": token,
        "token_type": "bearer"
    }


# =========================
# Ask (Create or Continue Conversation)
# =========================
@app.post("/ask")
def ask(
    q: Question,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Create new conversation
    if q.conversation_id is None:
        conversation = Conversation(
            title=q.question[:30],
            user_id=current_user.id
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
    else:
        conversation = db.query(Conversation).filter(
            Conversation.id == q.conversation_id,
            Conversation.user_id == current_user.id
        ).first()

        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")

    answer = ask_rag(q.question)

    chat = Chat(
        question=q.question,
        answer=answer,
        user_id=current_user.id,
        conversation_id=conversation.id
    )

    db.add(chat)
    db.commit()

    return {
        "answer": answer,
        "conversation_id": conversation.id
    }


# =========================
# Get All Conversations (SAFE JSON)
# =========================
@app.get("/conversations")
def get_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    conversations = db.query(Conversation).filter(
        Conversation.user_id == current_user.id
    ).order_by(Conversation.id.desc()).all()

    return [
        {
            "id": convo.id,
            "title": convo.title,
            "created_at": convo.created_at
        }
        for convo in conversations
    ]


# =========================
# Get Messages of One Conversation (SAFE JSON)
# =========================
@app.get("/conversations/{conversation_id}")
def get_conversation_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    chats = db.query(Chat).filter(
        Chat.conversation_id == conversation_id,
        Chat.user_id == current_user.id
    ).all()

    return [
        {
            "question": chat.question,
            "answer": chat.answer
        }
        for chat in chats
    ]


# =========================
# Old History Endpoint (Optional)
# =========================
@app.get("/history")
def get_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    chats = db.query(Chat).filter(Chat.user_id == current_user.id).all()

    return [
        {
            "question": chat.question,
            "answer": chat.answer
        }
        for chat in chats
    ]