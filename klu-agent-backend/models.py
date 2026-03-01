from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base


# =========================
# User Model
# =========================
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)

    conversations = relationship("Conversation", back_populates="user")
    chats = relationship("Chat", back_populates="user")


# =========================
# Conversation Model
# =========================
class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String)
    created_at = Column(String, default=str(datetime.utcnow()))

    user_id = Column(Integer, ForeignKey("users.id"))

    user = relationship("User", back_populates="conversations")
    chats = relationship("Chat", back_populates="conversation")


# =========================
# Chat Model
# =========================
class Chat(Base):
    __tablename__ = "chats"

    id = Column(Integer, primary_key=True, index=True)
    question = Column(String)
    answer = Column(String)

    user_id = Column(Integer, ForeignKey("users.id"))
    conversation_id = Column(Integer, ForeignKey("conversations.id"))

    user = relationship("User", back_populates="chats")
    conversation = relationship("Conversation", back_populates="chats")