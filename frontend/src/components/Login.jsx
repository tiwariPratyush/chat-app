import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const { login } = useAuth();
    const navigate = useNavigate();
    const [error, setError] = useState('');

    // Handle Google Login
    // We need to load Google script
    useEffect(() => {
        /* global google */
        if (window.google) {
            google.accounts.id.initialize({
                client_id: "YOUR_GOOGLE_CLIENT_ID", // Replace with real ID
                callback: handleGoogleResponse
            });
            google.accounts.id.renderButton(
                document.getElementById("googleButton"),
                { theme: "outline", size: "large", width: "100%" }
            );
        }
    }, []);

    const handleGoogleResponse = async (response) => {
        try {
            const res = await api.post('/users/google-login', { token: response.credential });
            localStorage.setItem('token', res.data.access_token);
            window.location.href = '/';
        } catch (e) {
            setError("Google login failed");
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await login(username, password);
            navigate('/');
        } catch (err) {
            setError('Invalid username or password');
        }
    };

    return (
        <div className="auth-container">
            <div className="auth-card">
                <h2 className="auth-title">Welcome Back</h2>
                {error && <div style={{ color: 'var(--danger)', marginBottom: '1rem', textAlign: 'center' }}>{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Username</label>
                        <input
                            type="text"
                            className="form-input"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input
                            type="password"
                            className="form-input"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>
                    <button type="submit" className="btn-primary">Sign In</button>
                </form>

                <div style={{ margin: '1.5rem 0', textAlign: 'center', color: 'var(--text-secondary)' }}>OR</div>

                <div id="googleButton"></div>
                {/* Fallback/Disclaimer if script not loaded */}
                {/* <div style={{fontSize:'0.8rem', marginTop:'0.5rem', color:'#666'}}>* Requires Google Client ID in code</div> */}

                <Link to="/register" className="auth-link">Don't have an account? Sign Up</Link>
            </div>
        </div>
    );
};

export default Login;
