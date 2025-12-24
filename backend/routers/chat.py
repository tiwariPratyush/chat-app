from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException, UploadFile, File
from sqlmodel import Session, select, or_, and_
from typing import List
from backend.database import get_session
from backend.models import Message, User, MessageType
from backend.auth import get_current_user
from datetime import datetime
import json
import shutil
import os
import uuid

router = APIRouter(prefix="/chat", tags=["chat"])

UPLOAD_DIR = "backend/uploads"

class ConnectionManager:
    def __init__(self):
        # Map user_id to web socket connection
        self.active_connections: dict[int, WebSocket] = {}

    async def connect(self, websocket: WebSocket, user_id: int):
        await websocket.accept()
        self.active_connections[user_id] = websocket

    def disconnect(self, user_id: int):
        if user_id in self.active_connections:
            del self.active_connections[user_id]

    async def send_personal_message(self, message: str, user_id: int):
        if user_id in self.active_connections:
            await self.active_connections[user_id].send_text(message)

manager = ConnectionManager()

@router.get("/history/{friend_id}", response_model=List[Message])
def get_chat_history(friend_id: int, session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    query = select(Message).where(
        or_(
            and_(Message.sender_id == current_user.id, Message.receiver_id == friend_id),
            and_(Message.sender_id == friend_id, Message.receiver_id == current_user.id)
        )
    ).order_by(Message.timestamp)
    return session.exec(query).all()

@router.delete("/history/{friend_id}")
def clear_chat_history(friend_id: int, session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    query = select(Message).where(
        or_(
            and_(Message.sender_id == current_user.id, Message.receiver_id == friend_id),
            and_(Message.sender_id == friend_id, Message.receiver_id == current_user.id)
        )
    )
    messages = session.exec(query).all()
    for msg in messages:
        session.delete(msg)
    session.commit()
    return {"message": "History cleared"}

@router.post("/upload")
async def upload_file(file: UploadFile = File(...), session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    # 5MB limit check (approx, real check needs reading content or header)
    # Here we just save it.
    
    file_extension = file.filename.split('.')[-1]
    unique_filename = f"{uuid.uuid4()}.{file_extension}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    return {"filename": unique_filename, "url": f"/uploads/{unique_filename}", "content_type": file.content_type}

from backend.auth import oauth2_scheme, SECRET_KEY, ALGORITHM
from jose import jwt

async def get_current_user_ws(token: str, session: Session):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            return None
    except:
        return None
    user = session.exec(select(User).where(User.username == username)).first()
    return user

@router.websocket("/ws/{friend_id}")
async def websocket_endpoint(websocket: WebSocket, friend_id: int, token: str):
    from backend.database import engine
    with Session(engine) as session:
        user = await get_current_user_ws(token, session)
        if not user:
            await websocket.close(code=4001)
            return
        
        await manager.connect(websocket, user.id)
        try:
            while True:
                data = await websocket.receive_text()
                message_data = json.loads(data)
                
                content = message_data.get("content")
                attachment_url = message_data.get("attachment_url")
                msg_type = message_data.get("message_type", MessageType.TEXT)
                
                # WebRTC Signaling
                if msg_type == "signal":
                    # Forward signal to friend directly, do not save to DB
                    signal_data = {
                        "sender_id": user.id,
                        "receiver_id": friend_id,
                        "content": content, # This will be the SDP offer/answer/candidate JSON string
                        "message_type": "signal",
                        "timestamp": datetime.utcnow().isoformat()
                    }
                    await manager.send_personal_message(json.dumps(signal_data), friend_id)
                    continue

                new_message = Message(
                    sender_id=user.id, 
                    receiver_id=friend_id, 
                    content=content,
                    attachment_url=attachment_url,
                    message_type=msg_type
                )
                session.add(new_message)
                session.commit()
                session.refresh(new_message)
                
                response_data = {
                    "id": new_message.id,
                    "sender_id": new_message.sender_id,
                    "receiver_id": new_message.receiver_id,
                    "content": new_message.content,
                    "attachment_url": new_message.attachment_url,
                    "message_type": new_message.message_type,
                    "timestamp": new_message.timestamp.isoformat()
                }
                
                await manager.send_personal_message(json.dumps(response_data), friend_id)
                await manager.send_personal_message(json.dumps(response_data), user.id)
                
        except WebSocketDisconnect:
            manager.disconnect(user.id)
        except Exception as e:
            print(f"WS Error: {e}")
            manager.disconnect(user.id)
