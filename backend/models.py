from datetime import datetime
from typing import Optional
from sqlmodel import Field, SQLModel
from enum import Enum

class FriendshipStatus(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"

class MessageType(str, Enum):
    TEXT = "text"
    IMAGE = "image"
    FILE = "file"

class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    email: str = Field(unique=True, index=True)
    hashed_password: str
    avatar_url: Optional[str] = Field(default=None)
    bio: Optional[str] = Field(default=None)

class Friendship(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    friend_id: int = Field(foreign_key="user.id")
    status: FriendshipStatus = Field(default=FriendshipStatus.PENDING)

class Message(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    sender_id: int = Field(foreign_key="user.id")
    receiver_id: int = Field(foreign_key="user.id")
    content: Optional[str] = Field(default=None) # Can be empty if just a file?
    attachment_url: Optional[str] = Field(default=None)
    message_type: MessageType = Field(default=MessageType.TEXT)
    timestamp: datetime = Field(default_factory=datetime.utcnow)
