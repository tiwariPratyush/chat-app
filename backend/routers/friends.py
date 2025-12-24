from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select, or_, and_
from backend.database import get_session
from backend.models import User, Friendship, FriendshipStatus
from backend.auth import get_current_user

router = APIRouter(prefix="/friends", tags=["friends"])

@router.post("/request/{friend_id}")
def send_friend_request(friend_id: int, session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    if friend_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot friend yourself")
    
    # Check if exists
    query = select(Friendship).where(
        or_(
            and_(Friendship.user_id == current_user.id, Friendship.friend_id == friend_id),
            and_(Friendship.user_id == friend_id, Friendship.friend_id == current_user.id)
        )
    )
    existing = session.exec(query).first()
    if existing:
        raise HTTPException(status_code=400, detail="Friendship or request already exists")
    
    friendship = Friendship(user_id=current_user.id, friend_id=friend_id, status=FriendshipStatus.PENDING)
    session.add(friendship)
    session.commit()
    return {"message": "Friend request sent"}

@router.post("/accept/{friend_id}")
def accept_friend_request(friend_id: int, session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    # Find the request where friend_id is the sender (user_id) and current_user is the receiver (friend_id)
    query = select(Friendship).where(
        Friendship.user_id == friend_id,
        Friendship.friend_id == current_user.id,
        Friendship.status == FriendshipStatus.PENDING
    )
    friendship = session.exec(query).first()
    if not friendship:
        raise HTTPException(status_code=404, detail="Friend request not found")
    
    friendship.status = FriendshipStatus.ACCEPTED
    session.add(friendship)
    session.commit()
    return {"message": "Friend request accepted"}

@router.delete("/{friend_id}")
def remove_friend(friend_id: int, session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    query = select(Friendship).where(
        or_(
            and_(Friendship.user_id == current_user.id, Friendship.friend_id == friend_id),
            and_(Friendship.user_id == friend_id, Friendship.friend_id == current_user.id)
        )
    )
    friendship = session.exec(query).first()
    if not friendship:
        raise HTTPException(status_code=404, detail="Friendship not found")
    
    session.delete(friendship)
    session.commit()
    return {"message": "Friend removed"}

@router.get("/", response_model=list[User])
def get_friends(session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    # Get all accepted friendships
    query = select(Friendship).where(
        or_(Friendship.user_id == current_user.id, Friendship.friend_id == current_user.id),
        Friendship.status == FriendshipStatus.ACCEPTED
    )
    friendships = session.exec(query).all()
    
    friend_ids = []
    for f in friendships:
        if f.user_id == current_user.id:
            friend_ids.append(f.friend_id)
        else:
            friend_ids.append(f.user_id)
            
    if not friend_ids:
        return []
        
    return session.exec(select(User).where(User.id.in_(friend_ids))).all()

@router.get("/requests/received", response_model=list[User])
def get_friend_requests(session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    query = select(Friendship).where(
        Friendship.friend_id == current_user.id,
        Friendship.status == FriendshipStatus.PENDING
    )
    friendships = session.exec(query).all()
    sender_ids = [f.user_id for f in friendships]
    
    if not sender_ids:
        return []
        
    return session.exec(select(User).where(User.id.in_(sender_ids))).all()
