import React, { useState, useEffect, useRef } from 'react';
import { Upload, Send, ThumbsUp, MessageCircle, Video, Users, LogOut, Search, Plus, X } from 'lucide-react';

const API_URL = 'http://localhost:5000/api';
const SOCKET_URL = 'http://localhost:5000';

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [view, setView] = useState('videos');
  const [videos, setVideos] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [socket, setSocket] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (token) {
      fetchUser();
      initSocket();
    }
  }, [token]);

  useEffect(() => {
    if (view === 'videos') {
      fetchVideos();
    } else if (view === 'chat') {
      fetchRooms();
    }
  }, [view]);

  useEffect(() => {
    if (selectedRoom && socket) {
      fetchMessages();
      socket.emit('join_room', selectedRoom._id);
    }
  }, [selectedRoom]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const initSocket = async () => {
    const io = await import('socket.io-client');
    const newSocket = io.default(SOCKET_URL);
    
    newSocket.on('connect', () => {
      newSocket.emit('authenticate', token);
    });

    newSocket.on('new_message', (message) => {
      setMessages(prev => [...prev, message]);
    });

    newSocket.on('user_typing', (data) => {
      console.log(`${data.username} is typing...`);
    });

    setSocket(newSocket);

    return () => newSocket.close();
  };

  const fetchUser = async () => {
    try {
      const res = await fetch(`${API_URL}/users/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      } else {
        logout();
      }
    } catch (error) {
      console.error('Fetch user error:', error);
    }
  };

  const fetchVideos = async () => {
    try {
      const res = await fetch(`${API_URL}/videos?search=${searchQuery}`);
      const data = await res.json();
      setVideos(data.videos || []);
    } catch (error) {
      console.error('Fetch videos error:', error);
    }
  };

  const fetchRooms = async () => {
    try {
      const res = await fetch(`${API_URL}/rooms`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setRooms(data);
    } catch (error) {
      console.error('Fetch rooms error:', error);
    }
  };

  const fetchMessages = async () => {
    try {
      const res = await fetch(`${API_URL}/rooms/${selectedRoom._id}/messages`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setMessages(data);
    } catch (error) {
      console.error('Fetch messages error:', error);
    }
  };

  const login = async (email, password) => {
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (res.ok) {
        setToken(data.token);
        setUser(data.user);
        localStorage.setItem('token', data.token);
      } else {
        alert(data.error);
      }
    } catch (error) {
      alert('Login failed');
    }
  };

  const register = async (username, email, password) => {
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      const data = await res.json();
      if (res.ok) {
        setToken(data.token);
        setUser(data.user);
        localStorage.setItem('token', data.token);
      } else {
        alert(data.error);
      }
    } catch (error) {
      alert('Registration failed');
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    if (socket) socket.close();
  };

  const sendMessage = () => {
    if (messageInput.trim() && selectedRoom && socket) {
      socket.emit('send_message', {
        roomId: selectedRoom._id,
        text: messageInput,
        type: 'text'
      });
      setMessageInput('');
    }
  };

  const likeVideo = async (videoId) => {
    try {
      await fetch(`${API_URL}/videos/${videoId}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchVideos();
    } catch (error) {
      console.error('Like error:', error);
    }
  };

  const shareVideoToChat = (video) => {
    if (selectedRoom && socket) {
      socket.emit('send_message', {
        roomId: selectedRoom._id,
        text: `Shared: ${video.title}`,
        videoId: video._id,
        type: 'video'
      });
    }
  };

  if (!token) {
    return <AuthScreen onLogin={login} onRegister={register} />;
  }

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-white">
      <header className="bg-gray-800 border-b border-gray-700 p-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Video className="w-8 h-8 text-blue-500" />
          <h1 className="text-2xl font-bold">VideoChat</h1>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setView('videos')}
            className={`px-4 py-2 rounded ${view === 'videos' ? 'bg-blue-600' : 'bg-gray-700'}`}
          >
            Videos
          </button>
          <button
            onClick={() => setView('chat')}
            className={`px-4 py-2 rounded ${view === 'chat' ? 'bg-blue-600' : 'bg-gray-700'}`}
          >
            Chat
          </button>
          <button onClick={() => setShowUploadModal(true)} className="bg-green-600 px-4 py-2 rounded flex items-center gap-2">
            <Upload className="w-4 h-4" />
            Upload
          </button>
          <button onClick={logout} className="bg-red-600 px-4 py-2 rounded flex items-center gap-2">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-hidden flex">
        {view === 'videos' ? (
          <VideosView
            videos={videos}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onSearch={fetchVideos}
            onSelectVideo={setSelectedVideo}
            onLike={likeVideo}
            selectedVideo={selectedVideo}
            onShare={shareVideoToChat}
          />
        ) : (
          <ChatView
            rooms={rooms}
            selectedRoom={selectedRoom}
            setSelectedRoom={setSelectedRoom}
            messages={messages}
            messageInput={messageInput}
            setMessageInput={setMessageInput}
            onSendMessage={sendMessage}
            onCreateRoom={() => setShowCreateRoomModal(true)}
            messagesEndRef={messagesEndRef}
            user={user}
          />
        )}
      </div>

      {showUploadModal && (
        <UploadModal
          token={token}
          onClose={() => setShowUploadModal(false)}
          onSuccess={() => {
            setShowUploadModal(false);
            fetchVideos();
          }}
        />
      )}

      {showCreateRoomModal && (
        <CreateRoomModal
          token={token}
          onClose={() => setShowCreateRoomModal(false)}
          onSuccess={() => {
            setShowCreateRoomModal(false);
            fetchRooms();
          }}
        />
      )}
    </div>
  );
}

function AuthScreen({ onLogin, onRegister }) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = () => {
    if (isLogin) {
      onLogin(email, password);
    } else {
      onRegister(username, email, password);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-900">
      <div className="bg-gray-800 p-8 rounded-lg shadow-lg w-96">
        <div className="flex items-center justify-center mb-6">
          <Video className="w-12 h-12 text-blue-500" />
          <h1 className="text-3xl font-bold ml-3 text-white">VideoChat</h1>
        </div>
        <div className="space-y-4">
          {!isLogin && (
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
            className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={handleSubmit}
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 transition"
          >
            {isLogin ? 'Login' : 'Register'}
          </button>
        </div>
        <button
          onClick={() => setIsLogin(!isLogin)}
          className="w-full mt-4 text-blue-400 hover:text-blue-300"
        >
          {isLogin ? 'Need an account? Register' : 'Have an account? Login'}
        </button>
      </div>
    </div>
  );
}

function VideosView({ videos, searchQuery, setSearchQuery, onSearch, onSelectVideo, onLike, selectedVideo, onShare }) {
  return (
    <div className="flex-1 flex">
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mb-6 flex gap-2">
          <input
            type="text"
            placeholder="Search videos..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && onSearch()}
            className="flex-1 px-4 py-2 bg-gray-800 text-white rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button onClick={onSearch} className="bg-blue-600 px-6 py-2 rounded hover:bg-blue-700">
            <Search className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {videos.map((video) => (
            <div key={video._id} className="bg-gray-800 rounded-lg overflow-hidden hover:shadow-xl transition cursor-pointer">
              <div onClick={() => onSelectVideo(video)} className="relative pb-[56.25%] bg-gray-700">
                {video.thumbnail ? (
                  <img
                    src={`http://localhost:5000/uploads/thumbnails/${video.thumbnail}`}
                    alt={video.title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Video className="w-16 h-16 text-gray-600" />
                  </div>
                )}
              </div>
              <div className="p-4">
                <h3 className="font-bold text-lg mb-2 line-clamp-2">{video.title}</h3>
                <p className="text-gray-400 text-sm mb-3 line-clamp-2">{video.description}</p>
                <div className="flex items-center justify-between text-sm text-gray-400">
                  <span>{video.username}</span>
                  <span>{video.views} views</span>
                </div>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={() => onLike(video._id)}
                    className="flex items-center gap-1 bg-gray-700 px-3 py-1 rounded hover:bg-gray-600"
                  >
                    <ThumbsUp className="w-4 h-4" />
                    {video.likes?.length || 0}
                  </button>
                  <button
                    onClick={() => onShare(video)}
                    className="flex items-center gap-1 bg-blue-600 px-3 py-1 rounded hover:bg-blue-700"
                  >
                    <Send className="w-4 h-4" />
                    Share
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {selectedVideo && (
        <div className="w-1/3 bg-gray-800 border-l border-gray-700 overflow-y-auto">
          <div className="p-4 border-b border-gray-700 flex justify-between items-center">
            <h2 className="text-xl font-bold">Video Player</h2>
            <button onClick={() => onSelectVideo(null)} className="text-gray-400 hover:text-white">
              <X className="w-6 h-6" />
            </button>
          </div>
          <div className="p-4">
            <video
              controls
              className="w-full rounded mb-4 bg-black"
              src={`http://localhost:5000/uploads/videos/${selectedVideo.filename}`}
            />
            <h3 className="text-xl font-bold mb-2">{selectedVideo.title}</h3>
            <p className="text-gray-400 mb-4">{selectedVideo.description}</p>
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => onLike(selectedVideo._id)}
                className="flex items-center gap-2 bg-gray-700 px-4 py-2 rounded hover:bg-gray-600"
              >
                <ThumbsUp className="w-5 h-5" />
                {selectedVideo.likes?.length || 0}
              </button>
            </div>
            <div className="border-t border-gray-700 pt-4">
              <h4 className="font-bold mb-3">Comments ({selectedVideo.comments?.length || 0})</h4>
              <div className="space-y-3">
                {selectedVideo.comments?.map((comment, i) => (
                  <div key={i} className="bg-gray-700 p-3 rounded">
                    <div className="font-semibold text-sm">{comment.username}</div>
                    <div className="text-gray-300 text-sm">{comment.text}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ChatView({ rooms, selectedRoom, setSelectedRoom, messages, messageInput, setMessageInput, onSendMessage, onCreateRoom, messagesEndRef, user }) {
  return (
    <div className="flex-1 flex">
      <div className="w-64 bg-gray-800 border-r border-gray-700 overflow-y-auto">
        <div className="p-4 border-b border-gray-700 flex justify-between items-center">
          <h2 className="font-bold text-lg">Rooms</h2>
          <button onClick={onCreateRoom} className="bg-blue-600 p-2 rounded hover:bg-blue-700">
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div className="p-2">
          {rooms.map((room) => (
            <button
              key={room._id}
              onClick={() => setSelectedRoom(room)}
              className={`w-full text-left p-3 rounded mb-2 transition ${
                selectedRoom?._id === room._id ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'
              }`}
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                <div>
                  <div className="font-semibold">{room.name}</div>
                  <div className="text-xs text-gray-400">{room.members?.length || 0} members</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        {selectedRoom ? (
          <>
            <div className="bg-gray-800 border-b border-gray-700 p-4">
              <h2 className="text-xl font-bold">{selectedRoom.name}</h2>
              <p className="text-sm text-gray-400">{selectedRoom.description}</p>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.userId === user?._id ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-xs lg:max-w-md ${msg.userId === user?._id ? 'bg-blue-600' : 'bg-gray-700'} rounded-lg p-3`}>
                    <div className="text-xs text-gray-300 mb-1">{msg.username}</div>
                    {msg.type === 'video' && msg.videoId ? (
                      <div className="bg-gray-800 p-2 rounded mb-2">
                        <div className="text-sm font-semibold">{msg.videoId.title}</div>
                        <div className="text-xs text-gray-400">Video shared</div>
                      </div>
                    ) : null}
                    <div className="text-sm">{msg.text}</div>
                    <div className="text-xs text-gray-400 mt-1">
                      {new Date(msg.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <div className="bg-gray-800 border-t border-gray-700 p-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && onSendMessage()}
                  placeholder="Type a message..."
                  className="flex-1 px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button onClick={onSendMessage} className="bg-blue-600 px-6 py-2 rounded hover:bg-blue-700">
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-400">
            <div className="text-center">
              <MessageCircle className="w-16 h-16 mx-auto mb-4" />
              <p>Select a room to start chatting</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function UploadModal({ token, onClose, onSuccess }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async () => {
    if (!videoFile) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('video', videoFile);
    if (thumbnailFile) formData.append('thumbnail', thumbnailFile);

    try {
      const res = await fetch(`${API_URL}/videos/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        onSuccess();
      } else {
        alert('Upload failed');
      }
    } catch (error) {
      alert('Upload error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg p-6 w-96">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Upload Video</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <textarea
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-blue-500 h-24"
          />
          <div>
            <label className="block text-sm mb-2">Video File</label>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => setVideoFile(e.target.files[0])}
              className="w-full text-sm text-gray-400"
            />
          </div>
          <div>
            <label className="block text-sm mb-2">Thumbnail (optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setThumbnailFile(e.target.files[0])}
              className="w-full text-sm text-gray-400"
            />
          </div>
          <button
            onClick={handleSubmit}
            disabled={uploading}
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:bg-gray-600"
          >
            {uploading ? 'Uploading...' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
}

function CreateRoomModal({ token, onClose, onSuccess }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  const handleSubmit = async () => {
    try {
      const res = await fetch(`${API_URL}/rooms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name, description, isPrivate })
      });
      if (res.ok) {
        onSuccess();
      }
    } catch (error) {
      alert('Failed to create room');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg p-6 w-96">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Create Room</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Room Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <textarea
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-blue-500 h-24"
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              className="w-4 h-4"
            />
            Private Room
          </label>
          <button
            onClick={handleSubmit}
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
          >
            Create Room
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
