import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, LogOut, Layout } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const [boards, setBoards] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // 1. Fetch all boards on mount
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
    try {
      const { data } = await api.post('/boards', { title: newTitle });
      // data returns { board, columns } — add owner info for display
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

  // 3. Delete a board (only available to the board owner)
  const handleDeleteBoard = async (e, boardId) => {
    e.stopPropagation(); // Prevent triggering the card's onClick navigation
    if (!window.confirm('Delete this board and all its tasks?')) return;
    try {
      await api.delete(`/boards/${boardId}`);
      setBoards(boards.filter((b) => b._id !== boardId));
    } catch (err) {
      alert(err.response?.data?.message || 'Could not delete board');
    }
  };

  return (
    <div style={styles.page}>
      {/* Top Navbar */}
      <header style={styles.navbar}>
        <div style={styles.brand}>
          <Layout size={22} />
          <span>KanbanSync</span>
        </div>
        <div style={styles.userSection}>
          <span>Hi, <strong>{user?.name}</strong></span>
          <button onClick={logout} style={styles.logoutBtn}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main style={styles.container}>
        <div style={styles.headerRow}>
          <h2>Your Workspaces</h2>

          {/* Create Board Form */}
          <form onSubmit={handleCreateBoard} style={styles.createForm}>
            <input
              type="text"
              placeholder="New board title..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              style={styles.input}
            />
            <button type="submit" style={styles.createBtn}>
              <Plus size={18} /> Create Board
            </button>
          </form>
        </div>

        {error && <p style={styles.error}>{error}</p>}

        {loading ? (
          <p>Loading boards...</p>
        ) : boards.length === 0 ? (
          <p style={styles.empty}>No boards yet. Create your first workspace above!</p>
        ) : (
          <div style={styles.grid}>
            {boards.map((board) => {
              const isOwner = board.owner?._id === user?._id;
              return (
                <div
                  key={board._id}
                  onClick={() => navigate(`/board/${board._id}`)}
                  style={styles.boardCard}
                >
                  <div style={styles.cardTop}>
                    <h3 style={styles.boardTitle}>{board.title}</h3>
                    {isOwner && (
                      <button
                        onClick={(e) => handleDeleteBoard(e, board._id)}
                        style={styles.deleteBtn}
                        title="Delete board"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                  <p style={styles.meta}>
                    Owner: {isOwner ? 'You' : board.owner?.name} • {board.members?.length || 1} member(s)
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

// Swap these colors with your chosen theme palette!
const styles = {
  page: { minHeight: '100vh', background: '#f4f6f8', fontFamily: 'system-ui, sans-serif', color: '#1e293b' },
  navbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 2rem', background: '#ffffff', borderBottom: '1px solid #e2e8f0' },
  brand: { display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '700', fontSize: '18px', color: '#2d6a4f' },
  userSection: { display: 'flex', alignItems: 'center', gap: '16px', fontSize: '14px' },
  logoutBtn: { display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' },
  container: { maxWidth: '1000px', margin: '0 auto', padding: '2rem' },
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' },
  createForm: { display: 'flex', gap: '8px' },
  input: { padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px', width: '220px' },
  createBtn: { display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '6px', border: 'none', background: '#2d6a4f', color: '#fff', fontWeight: '600', cursor: 'pointer' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' },
  boardCard: { background: '#ffffff', padding: '1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0', cursor: 'pointer', boxShadow: '0 2px 6px rgba(0,0,0,0.04)', transition: 'transform 0.15s' },
  cardTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' },
  boardTitle: { margin: '0 0 8px 0', fontSize: '16px' },
  deleteBtn: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' },
  meta: { margin: 0, fontSize: '13px', color: '#64748b' },
  error: { color: '#dc2626', fontSize: '14px' },
  empty: { color: '#64748b', textAlign: 'center', marginTop: '3rem' },
};
