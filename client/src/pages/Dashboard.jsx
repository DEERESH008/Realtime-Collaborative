import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, LogOut, LayoutDashboard, Pencil, Check, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import '../styles/dashboard.css';

export default function Dashboard() {
  const [boards, setBoards] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { user, logout, updateProfile } = useAuth();
  const [isEditingName, setIsEditingName] = useState(false);
  const [profileName, setProfileName] = useState(user?.name || '');
  const navigate = useNavigate();

  // 1. Load user's boards when page mounts
  useEffect(() => {
    const fetchBoards = async () => {
      try {
        const { data } = await api.get('/boards');
        setBoards(data);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load boards');
      } finally {
        setLoading(false);
      }
    };
    fetchBoards();
  }, []);

  // 2. Create a new board
  const handleCreateBoard = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setError('');
    try {
      const { data } = await api.post('/boards', { title: newTitle });
      const createdBoard = {
        ...data.board,
        owner: { _id: user._id, name: user.name, email: user.email },
      };
      setBoards([createdBoard, ...boards]);
      setNewTitle('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create board');
    }
  };

  // 3. Delete a board (owner only)
  const handleDeleteBoard = async (e, boardId) => {
    e.stopPropagation();
    if (!window.confirm('Delete this board and all its tasks?')) return;
    try {
      await api.delete(`/boards/${boardId}`);
      setBoards(boards.filter((b) => b._id !== boardId));
    } catch (err) {
      alert(err.response?.data?.message || 'Could not delete board');
    }
  };

  // 4. Save updated display name
  const handleSaveName = async (e) => {
    e.preventDefault();
    if (!profileName.trim() || profileName.trim() === user?.name) {
      setIsEditingName(false);
      return;
    }
    try {
      await updateProfile(profileName.trim());
      setIsEditingName(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update name');
    }
  };

  return (
    <div className="dash-page">
      <div className="dash-orb-1" />
      <div className="dash-orb-2" />

      {/* Top Glass Navbar */}
      <header className="dash-navbar">
        <div className="dash-brand">
          <LayoutDashboard size={22} />
          <span>KanbanSync</span>
        </div>

        <div className="dash-user-area">
          {isEditingName ? (
            <form
              onSubmit={handleSaveName}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                autoFocus
                className="dash-input"
                style={{ padding: '6px 10px', width: '160px', fontSize: '13px' }}
              />
              <button
                type="submit"
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
                title="Save name"
              >
                <Check size={16} color="#2d6a4f" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditingName(false);
                  setProfileName(user?.name || '');
                }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
                title="Cancel"
              >
                <X size={16} color="#4a6358" />
              </button>
            </form>
          ) : (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              Hi, <strong>{user?.name}</strong>
              <button
                type="button"
                onClick={() => {
                  setProfileName(user?.name || '');
                  setIsEditingName(true);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'inline-flex',
                  color: '#4a6358',
                }}
                title="Edit display name"
              >
                <Pencil size={13} />
              </button>
            </span>
          )}

          <button onClick={logout} className="dash-logout-btn">
            <LogOut size={15} /> Logout
          </button>
        </div>
      </header>

      {/* Workspace Grid */}
      <main className="dash-container">
        <div className="dash-header-row">
          <h2 className="dash-heading">Your Workspaces</h2>

          <form onSubmit={handleCreateBoard} className="dash-create-form">
            <input
              type="text"
              placeholder="New board title..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="dash-input"
            />
            <button type="submit" className="dash-floating-btn">
              <Plus size={17} /> Create Board
            </button>
          </form>
        </div>

        {error && <p className="dash-error">{error}</p>}

        {loading ? (
          <p>Loading workspaces...</p>
        ) : boards.length === 0 ? (
          <div className="dash-empty">
            No boards yet. Create your first workspace above!
          </div>
        ) : (
          <div className="dash-grid">
            {boards.map((board) => {
              const isOwner = board.owner?._id === user?._id;
              return (
                <div
                  key={board._id}
                  onClick={() => navigate(`/board/${board._id}`)}
                  className="dash-board-card"
                >
                  <div className="dash-card-top">
                    <h3 className="dash-board-title">{board.title}</h3>
                    {isOwner && (
                      <button
                        onClick={(e) => handleDeleteBoard(e, board._id)}
                        className="dash-delete-btn"
                        title="Delete board"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  <p className="dash-meta">
                    Owner: {isOwner ? 'You' : board.owner?.name} • {board.members?.length || 1} member(s)
                  </p>
                  <span className="dash-role-badge">
                    {isOwner ? 'Admin / Owner' : 'Collaborator'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
