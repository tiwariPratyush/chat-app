import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import FriendList from './FriendList';
import ChatWindow from './ChatWindow';
import ProfileModal from './ProfileModal';
import { LogOut, Settings } from 'lucide-react';

const ChatDashboard = () => {
    const { user, logout, loading } = useAuth();
    const [selectedFriend, setSelectedFriend] = useState(null);
    const [showProfile, setShowProfile] = useState(false);

    // If user updates profile, we need to refresh or update context state. 
    // Ideally context provides update function. For now simple reload.
    const handleProfileUpdate = () => {
        window.location.reload();
    };

    const handleDeleteFriend = () => {
        setSelectedFriend(null);
        // FriendList will auto refresh via interval or we should trigger it.
    };

    return (
        <div className="dashboard-container">
            <div className="sidebar">
                <div className="user-profile">
                    <div className="avatar large" onClick={() => setShowProfile(true)} style={{ cursor: 'pointer' }}>
                        {user?.avatar_url ? <img src={user.avatar_url} alt="av" className="avatar-img-small" style={{ width: '100%', height: '100%', borderRadius: '50%' }} /> : user?.username[0].toUpperCase()}
                    </div>
                    <div className="username" onClick={() => setShowProfile(true)} style={{ cursor: 'pointer' }}>{user?.username}</div>

                    <button onClick={() => setShowProfile(true)} className="icon-btn" style={{ marginLeft: 'auto' }}><Settings size={18} /></button>
                    <button onClick={logout} className="logout-btn"><LogOut size={18} /></button>
                </div>
                <FriendList
                    onSelectFriend={setSelectedFriend}
                    selectedFriendId={selectedFriend?.id}
                />
            </div>
            <div className="main-content">
                {selectedFriend ? (
                    <ChatWindow
                        friend={selectedFriend}
                        onDeleteFriend={handleDeleteFriend}
                    />
                ) : (
                    <div className="empty-chat">
                        <h2>Select a friend to start chatting</h2>
                        <p>Or find new friends in the sidebar.</p>
                    </div>
                )}
            </div>
            {showProfile && (
                <ProfileModal
                    user={user}
                    onClose={() => setShowProfile(false)}
                    onUpdate={handleProfileUpdate}
                />
            )}
        </div>
    );
};

export default ChatDashboard;
