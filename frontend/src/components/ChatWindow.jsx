import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { Send, MoreVertical, Paperclip, Trash2, UserMinus, Video, PhoneOff, PhoneIncoming, Mic, MicOff, VideoOff, Monitor } from 'lucide-react';

const ChatWindow = ({ friend, onDeleteFriend }) => {
    const { user } = useAuth();
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [showOptions, setShowOptions] = useState(false);
    const ws = useRef(null);
    const scrollRef = useRef(null);
    const fileInputRef = useRef(null);

    // Video Call State
    const [isCallActive, setIsCallActive] = useState(false);
    const [incomingCall, setIncomingCall] = useState(null);
    const [localStream, setLocalStream] = useState(null);
    const [isMuted, setIsMuted] = useState(false);
    const [isVideoOff, setIsVideoOff] = useState(false);

    const localVideoRef = useRef(null);
    const remoteVideoRef = useRef(null);
    const peerConnection = useRef(null);
    const audioRef = useRef(new Audio('https://codeskulptor-demos.commondatastorage.googleapis.com/GalaxyInvaders/theme_01.mp3')); // Placeholder RingtoneURL

    const iceServers = {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            // In a real app, add TURN servers here
        ]
    };

    const initializePeerConnection = async () => {
        const pc = new RTCPeerConnection(iceServers);

        pc.onicecandidate = (event) => {
            if (event.candidate && ws.current) {
                ws.current.send(JSON.stringify({
                    message_type: 'signal',
                    content: JSON.stringify({ type: 'candidate', candidate: event.candidate })
                }));
            }
        };

        pc.ontrack = (event) => {
            if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = event.streams[0];
            }
        };

        return pc;
    };

    const startCall = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            setLocalStream(stream);
            setIsCallActive(true);

            // Wait for UI to render so Ref is valid
            // In React updates are async, so we might need useEffect or timeout, but let's try setting stream in useEffect
        } catch (err) {
            console.error("Error accessing media devices:", err);
            alert("Could not access camera/microphone");
        }
    };

    // Effect to handle local stream attachment when call starts
    useEffect(() => {
        if (isCallActive && localStream && localVideoRef.current) {
            localVideoRef.current.srcObject = localStream;

            // If we are the initiator (not answering incoming), creates offer
            if (!incomingCall && !peerConnection.current) {
                const initCall = async () => {
                    const pc = await initializePeerConnection();
                    peerConnection.current = pc;

                    localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);

                    if (ws.current) {
                        ws.current.send(JSON.stringify({
                            message_type: 'signal',
                            content: JSON.stringify({ type: 'offer', sdp: offer })
                        }));
                    }
                };
                initCall();
            }
        }
    }, [isCallActive, localStream]);

    const answerCall = async () => {
        if (!incomingCall) return;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            setLocalStream(stream);
            setIsCallActive(true);
            setIncomingCall(null);

            const pc = await initializePeerConnection();
            peerConnection.current = pc;

            stream.getTracks().forEach(track => pc.addTrack(track, stream));

            const offer = JSON.parse(incomingCall.content).sdp;
            await pc.setRemoteDescription(new RTCSessionDescription(offer));

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            if (ws.current) {
                ws.current.send(JSON.stringify({
                    message_type: 'signal',
                    content: JSON.stringify({ type: 'answer', sdp: answer })
                }));
            }

            // Process any queued candidates could be handled here if we stored them

        } catch (err) {
            console.error("Error answering call:", err);
        }
    };

    // Ringtone Effect
    useEffect(() => {
        if (incomingCall && !isCallActive) {
            audioRef.current.loop = true;
            audioRef.current.play().catch(e => console.log("Audio play failed (interaction required):", e));
        } else {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
        }
    }, [incomingCall, isCallActive]);

    const toggleAudio = () => {
        if (localStream) {
            const audioTrack = localStream.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                setIsMuted(!audioTrack.enabled);
            }
        }
    };

    const toggleVideo = () => {
        if (localStream) {
            const videoTrack = localStream.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled;
                setIsVideoOff(!videoTrack.enabled);
            }
        }
    };

    const shareScreen = async () => {
        try {
            const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
            const screenTrack = screenStream.getVideoTracks()[0];

            if (peerConnection.current) {
                const sender = peerConnection.current.getSenders().find(s => s.track.kind === 'video');
                if (sender) {
                    sender.replaceTrack(screenTrack);
                }
            }

            if (localVideoRef.current) {
                localVideoRef.current.srcObject = screenStream;
            }

            // Revert back when screen sharing stops
            screenTrack.onended = () => {
                if (localStream) {
                    const cameraTrack = localStream.getVideoTracks()[0];
                    if (peerConnection.current) {
                        const sender = peerConnection.current.getSenders().find(s => s.track.kind === 'video');
                        if (sender) {
                            sender.replaceTrack(cameraTrack);
                        }
                    }
                    if (localVideoRef.current) {
                        localVideoRef.current.srcObject = localStream;
                    }
                }
            };

        } catch (err) {
            console.error("Error sharing screen:", err);
        }
    };

    const endCall = () => {
        if (peerConnection.current) {
            peerConnection.current.close();
            peerConnection.current = null;
        }
        if (localStream) {
            localStream.getTracks().forEach(track => track.stop());
            setLocalStream(null);
        }
        setIsCallActive(false);
        setIncomingCall(null);
        setIsMuted(false);
        setIsVideoOff(false);
    };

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

        ws.current.onmessage = async (event) => {
            const message = JSON.parse(event.data);

            if (message.message_type === 'signal') {
                const signal = JSON.parse(message.content);

                if (signal.type === 'offer') {
                    // Incoming call
                    setIncomingCall(message);
                } else if (signal.type === 'answer') {
                    if (peerConnection.current) {
                        await peerConnection.current.setRemoteDescription(new RTCSessionDescription(signal.sdp));
                    }
                } else if (signal.type === 'candidate') {
                    if (peerConnection.current) {
                        await peerConnection.current.addIceCandidate(new RTCIceCandidate(signal.candidate));
                    }
                }
            } else {
                setMessages(prev => [...prev, message]);
            }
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

                {/* Video Call Button */}
                <div style={{ marginLeft: 'auto', marginRight: '1rem' }}>
                    <button className="icon-btn" onClick={startCall}><Video size={24} /></button>
                </div>

                <div style={{ position: 'relative' }} ref={menuRef}>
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
            {/* Incoming Call Modal */}
            {incomingCall && !isCallActive && (
                <div className="call-modal-overlay">
                    <div className="call-modal">
                        <div className="avatar large pulse">
                            {friend.avatar_url ? <img src={friend.avatar_url} alt="av" /> : friend.username[0]}
                        </div>
                        <h3>Incoming Call from {friend.username}...</h3>
                        <div className="call-actions">
                            <button className="btn-call accept" onClick={answerCall}><PhoneIncoming /> Accept</button>
                            <button className="btn-call decline" onClick={() => setIncomingCall(null)}><PhoneOff /> Decline</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Video Call Overlay */}
            {isCallActive && (
                <div className="video-call-overlay">
                    <div className="video-container">
                        <video ref={remoteVideoRef} autoPlay playsInline className="remote-video" />
                        <video ref={localVideoRef} autoPlay playsInline muted className="local-video" />
                    </div>
                    <div className="call-controls">
                        <button className={`btn-call icon ${isMuted ? 'active' : ''}`} onClick={toggleAudio}>
                            {isMuted ? <MicOff /> : <Mic />}
                        </button>
                        <button className={`btn-call icon ${isVideoOff ? 'active' : ''}`} onClick={toggleVideo}>
                            {isVideoOff ? <VideoOff /> : <Video />}
                        </button>
                        <button className="btn-call icon" onClick={shareScreen}>
                            <Monitor />
                        </button>
                        <button className="btn-call end" onClick={endCall}><PhoneOff /></button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChatWindow;
