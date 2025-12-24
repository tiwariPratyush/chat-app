import React, { useState } from 'react';
import api from '../api';
import { X, Camera } from 'lucide-react';

const ProfileModal = ({ onClose, user, onUpdate }) => {
    const [bio, setBio] = useState(user.bio || '');
    const [avatarUrl, setAvatarUrl] = useState(user.avatar_url || '');
    const [loading, setLoading] = useState(false);

    const handleUpdate = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await api.put('/users/me', { bio, avatar_url: avatarUrl });
            onUpdate(res.data);
            onClose();
        } catch (e) {
            alert("Failed to update profile");
        } finally {
            setLoading(false);
        }
    };

    const handleAvatarUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await api.post('/chat/upload', formData);
            // Backend returns relative path /uploads/filename. 
            // We need full URL for frontend if it's on different port? 
            // But we have proxy. So /api/uploads/...? No, static mount is on root /uploads?
            // Wait, backend mount is app.mount("/uploads"). So it is http://localhost:8000/uploads
            // Our proxy handles /api. We might need a proxy for /uploads too or just use full URL.
            // Let's assume proxy handles /uploads if defining it.
            // Actually, let's fix api logic to return full or proxy path.
            // For now, let's assume /uploads is not proxied by default Vite config I wrote.
            // I should update vite config to proxy /uploads too.
            setAvatarUrl(res.data.url);
        } catch (e) {
            alert("Failed to upload avatar");
        }
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <button className="close-btn" onClick={onClose}><X /></button>
                <h2>Edit Profile</h2>

                <div className="profile-edit-header">
                    <div className="avatar-edit">
                        {avatarUrl ? (
                            <img src={avatarUrl} alt="Avatar" className="avatar-img" />
                        ) : (
                            <div className="avatar-placeholder large">{user.username[0]}</div>
                        )}
                        <label className="upload-btn">
                            <Camera size={16} />
                            <input type="file" hidden onChange={handleAvatarUpload} accept="image/*" />
                        </label>
                    </div>
                    <div className="username-display">@{user.username}</div>
                </div>

                <form onSubmit={handleUpdate}>
                    <div className="form-group">
                        <label className="form-label">Bio</label>
                        <textarea
                            className="form-input"
                            rows="3"
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            placeholder="Tell us about yourself..."
                        />
                    </div>
                    <button type="submit" className="btn-primary" disabled={loading}>
                        {loading ? 'Saving...' : 'Save Changes'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ProfileModal;
