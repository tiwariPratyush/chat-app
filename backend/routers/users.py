from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from backend.database import get_session
from backend.models import User
from backend.auth import get_password_hash, create_access_token, get_current_user, verify_google_token
from datetime import timedelta
from typing import Optional
from pydantic import BaseModel
import secrets

router = APIRouter()

class GoogleLogin(BaseModel):
    token: str

@router.post("/google-login")
async def google_login(login_data: GoogleLogin, session: Session = Depends(get_session)):
    google_user = await verify_google_token(login_data.token)
    if not google_user:
        raise HTTPException(status_code=400, detail="Invalid Google token")
    
    email = google_user.get("email")
    if not email:
        raise HTTPException(status_code=400, detail="Email not found in Google token")
        
    # Check if user exists
    user = session.exec(select(User).where(User.email == email)).first()
    
    if not user:
        # Create new user
        # Generate random password
        random_password = secrets.token_urlsafe(16)
        username = email.split("@")[0] 
        # Ensure unique username
        base_username = username
        counter = 1
        while session.exec(select(User).where(User.username == username)).first():
            username = f"{base_username}{counter}"
            counter += 1
            
        user = User(
            email=email, 
            username=username, 
            hashed_password=get_password_hash(random_password),
            avatar_url=google_user.get("picture")
        )
        session.add(user)
        session.commit()
        session.refresh(user)
        
    access_token = create_access_token(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer", "user": user}

class UserUpdate(BaseModel):
    bio: Optional[str] = None
    avatar_url: Optional[str] = None

@router.post("/register", response_model=User)
def register(user: User, session: Session = Depends(get_session)):
    statement = select(User).where(User.username == user.username)
    if session.exec(statement).first():
        raise HTTPException(status_code=400, detail="Username already registered")
    
    hashed_password = get_password_hash(user.hashed_password)
    user.hashed_password = hashed_password
    session.add(user)
    session.commit()
    session.refresh(user)
    return user

from fastapi.security import OAuth2PasswordRequestForm
@router.post("/token")
def login(form_data: OAuth2PasswordRequestForm = Depends(), session: Session = Depends(get_session)):
    user = session.exec(select(User).where(User.username == form_data.username)).first()
    
    from backend.auth import verify_password
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token_expires = timedelta(minutes=60)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@router.get("/users/me", response_model=User)
def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user

@router.put("/users/me", response_model=User)
def update_user_me(user_update: UserUpdate, session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    if user_update.bio is not None:
        current_user.bio = user_update.bio
    if user_update.avatar_url is not None:
        current_user.avatar_url = user_update.avatar_url
        
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return current_user

@router.get("/users/", response_model=list[User])
def search_users(query: str = "", session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    if query:
        statement = select(User).where(User.username.contains(query)).where(User.id != current_user.id)
        return session.exec(statement).all()
    return []
