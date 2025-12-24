import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { Send, MoreVertical, Paperclip, Trash2, UserMinus } from 'lucide-react';

const ChatWindow = ({ friend, onDeleteFriend }) => {
    const { user } = useAuth();
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [showOptions, setShowOptions] = useState(false);
    const ws = useRef(null);
    const scrollRef = useRef(null);
    const fileInputRef = useRef(null);

    useEffect(() => {
        // Fetch History
        api.get(`/chat/history/${friend.id}`).then(res => {
            setMessages(res.data);
        });

        // Connect WS
        const token = localStorage.getItem('token');
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/api/chat/ws/${friend.id}?token=${token}`;

        ws.current = new WebSocket(wsUrl);

        ws.current.onopen = () => {
            console.log("Connected to WS");
        };

        ws.current.onmessage = (event) => {
            const message = JSON.parse(event.data);
            setMessages(prev => [...prev, message]);
        };

        ws.current.onclose = () => {
            console.log("WS Disconnected");
        };

        return () => {
            if (ws.current) ws.current.close();
        };
    }, [friend.id]);

    useEffect(() => {
        scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const sendMessage = (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        if (ws.current && ws.current.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify({ content: input, message_type: 'text' }));
            setInput('');
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            alert("File size limit is 5MB");
            return;
        }

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await api.post('/chat/upload', formData);
            const { url, content_type } = res.data;

            if (ws.current && ws.current.readyState === WebSocket.OPEN) {
                const msgType = content_type.startsWith('image/') ? 'image' : 'file';
                ws.current.send(JSON.stringify({
                    content: file.name,
                    attachment_url: url,
                    message_type: msgType
                }));
            }
        } catch (err) {
            alert("Upload failed");
        }
    };

    const clearChat = async () => {
        if (window.confirm("Delete chat history?")) {
            await api.delete(`/chat/history/${friend.id}`);
            setMessages([]);
            setShowOptions(false);
        }
    };

    const removeFriend = async () => {
        if (window.confirm(`Remove ${friend.username} from friends?`)) {
            await api.delete(`/friends/${friend.id}`);
            onDeleteFriend(); // Callback to clear selection
        }
    };

    const menuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowOptions(false);
            }
        };

        if (showOptions) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showOptions]);

    return (
        <div className="chat-window" style={{ width: '100%' }}>
            <div className="chat-header">
                <div className="user-details">
                    <div className="avatar">
                        {friend.avatar_url ? <img src={friend.avatar_url} alt="av" className="avatar-img-small" style={{ width: '100%', height: '100%', borderRadius: '50%' }} /> : friend.username[0].toUpperCase()}
                    </div>
                    <div>
                        <h3>{friend.username}</h3>
                        <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>{friend.bio}</span>
                    </div>
                </div>
                <div style={{ position: 'relative', marginLeft: 'auto' }} ref={menuRef}>
                    <button className="icon-btn" onClick={() => setShowOptions(!showOptions)}><MoreVertical size={20} /></button>
                    {showOptions && (
                        <div className="options-menu">
                            <button className="menu-item danger" onClick={clearChat}><Trash2 size={16} /> Clear Chat</button>
                            <button className="menu-item danger" onClick={removeFriend}><UserMinus size={16} /> Remove Friend</button>
                        </div>
                    )}
                </div>
            </div>

            <div className="messages-area">
                {messages.map((msg, i) => {
                    const isMe = msg.sender_id === user.id;
                    return (
                        <div key={i} className={`message-bubble ${isMe ? 'mine' : 'theirs'}`}>
                            {/* Render Content based on Type */}
                            {msg.message_type === 'image' && (
                                <div style={{ marginBottom: '0.5rem' }}>
                                    <img src={msg.attachment_url} alt="attachment" className="attachment-preview" />
                                </div>
                            )}
                            {msg.message_type === 'file' && (
                                <a href={msg.attachment_url} target="_blank" rel="noreferrer" className="file-attachment">
                                    <Paperclip size={16} />
                                    {msg.content}
                                </a>
                            )}
                            {msg.message_type === 'text' && msg.content}

                            <div className="timestamp">{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                        </div>
                    )
                })}
                <div ref={scrollRef} />
            </div>

            <div className="chat-input-area">
                <form onSubmit={sendMessage}>
                    <div className="chat-input-actions">
                        <button type="button" className="icon-btn" onClick={() => fileInputRef.current.click()}>
                            <Paperclip size={20} />
                        </button>
                        <input type="file" ref={fileInputRef} hidden onChange={handleFileUpload} />
                    </div>
                    <input
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        placeholder="Type a message..."
                    />
                    <button type="submit"><Send size={20} /></button>
                </form>
            </div>
        </div>
    );
};

export default ChatWindow;
