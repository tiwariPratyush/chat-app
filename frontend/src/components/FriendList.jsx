import React, { useState, useEffect } from 'react';
import api from '../api';
import { UserPlus, UserCheck, MessageSquare, X } from 'lucide-react';

const FriendList = ({ onSelectFriend, selectedFriendId }) => {
    const [friends, setFriends] = useState([]);
    const [requests, setRequests] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [tab, setTab] = useState('friends'); // friends, requests, search

    const fetchFriends = async () => {
        const res = await api.get('/friends/');
        setFriends(res.data);
    };

    const fetchRequests = async () => {
        const res = await api.get('/friends/requests/received');
        setRequests(res.data);
    };

    useEffect(() => {
        fetchFriends();
        fetchRequests();
        // Poll for requests every 10s? Or just once for now.
        const interval = setInterval(fetchRequests, 10000);
        return () => clearInterval(interval);
    }, []);

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchQuery) return;
        const res = await api.get(`/users/?query=${searchQuery}`);
        setSearchResults(res.data);
    };

    const sendRequest = async (id) => {
        try {
            await api.post(`/friends/request/${id}`);
            setTab('friends'); // Switch back or show success
            alert('Request sent!');
            setSearchQuery('');
            setSearchResults([]);
        } catch (e) {
            alert(e.response?.data?.detail || "Error sending request");
        }
    };

    const acceptRequest = async (id) => {
        await api.post(`/friends/accept/${id}`);
        fetchRequests();
        fetchFriends();
    };

    return (
        <div className="friend-sidebar">
            <div className="sidebar-header">
                <button className={tab === 'friends' ? 'active' : ''} onClick={() => setTab('friends')}>
                    <MessageSquare size={20} />
                </button>
                <button className={tab === 'requests' ? 'active' : ''} onClick={() => setTab('requests')}>
                    <div style={{ position: 'relative' }}>
                        <UserCheck size={20} />
                        {requests.length > 0 && <span className="badge">{requests.length}</span>}
                    </div>
                </button>
                <button className={tab === 'search' ? 'active' : ''} onClick={() => setTab('search')}>
                    <UserPlus size={20} />
                </button>
            </div>

            <div className="sidebar-content">
                {tab === 'friends' && (
                    <div className="list-group">
                        <h3>Friends</h3>
                        {friends.map(friend => (
                            <div
                                key={friend.id}
                                className={`list-item ${selectedFriendId === friend.id ? 'selected' : ''}`}
                                onClick={() => onSelectFriend(friend)}
                            >
                                <div className="avatar">{friend.username[0].toUpperCase()}</div>
                                <div className="user-info">
                                    <div className="username">{friend.username}</div>
                                </div>
                            </div>
                        ))}
                        {friends.length === 0 && <p className="empty-state">No friends yet.</p>}
                    </div>
                )}

                {tab === 'requests' && (
                    <div className="list-group">
                        <h3>Friend Requests</h3>
                        {requests.map(user => (
                            <div key={user.id} className="list-item request-item">
                                <div className="user-details">
                                    <div className="avatar">{user.username[0].toUpperCase()}</div>
                                    <span>{user.username}</span>
                                </div>
                                <button className="btn-small" onClick={() => acceptRequest(user.id)}>Accept</button>
                            </div>
                        ))}
                        {requests.length === 0 && <p className="empty-state">No pending requests.</p>}
                    </div>
                )}

                {tab === 'search' && (
                    <div className="search-section">
                        <h3>Find Users</h3>
                        <form onSubmit={handleSearch} className="search-form">
                            <input
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                placeholder="Search username..."
                                className="search-input"
                            />
                        </form>
                        <div className="list-group">
                            {searchResults.map(user => (
                                <div key={user.id} className="list-item request-item">
                                    <span>{user.username}</span>
                                    <button className="btn-small primary" onClick={() => sendRequest(user.id)}>Add</button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default FriendList;
