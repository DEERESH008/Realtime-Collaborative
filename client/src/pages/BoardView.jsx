import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { ArrowLeft, Plus, Trash2, UserPlus, Lock, X, Pencil ,Search ,GripVertical ,Calendar , Users ,History , CheckSquare } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import '../styles/board.css';

const AVAILABLE_LABELS = ['Bug', 'Feature', 'UI', 'Urgent', 'Backend'];

export default function BoardView() {
  const { id: boardId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const socketRef = useRef(null);

  const [board, setBoard] = useState(null);
  const [columns, setColumns] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [onlineUsers, setOnlineUsers] = useState([]);
  const [lockedCards, setLockedCards] = useState({});

  const [editingTask, setEditingTask] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPriority, setEditPriority] = useState('medium');

  const [editAssignee, setEditAssignee] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

  const [editLabels, setEditLabels] = useState([]);
  const [editChecklist, setEditChecklist] = useState([]);
  const [newSubtaskText, setNewSubtaskText] = useState('');



  const [newColTitle, setNewColTitle] = useState('');
  const [activeTaskCol, setActiveTaskCol] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('medium');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('editor');
const [showMembersModal, setShowMembersModal] = useState(false);

const [activities, setActivities] = useState([]);
const [showActivityDrawer, setShowActivityDrawer] = useState(false);


const currentMember = board?.members?.find(
  (m) => m.user._id === user?._id
);
const isCurrentUserAdmin = currentMember?.role === 'admin';

const isViewer = currentMember?.role === 'viewer';
const [toast, setToast] = useState(null); // { message, isError }

const showToast = (message, isError = false) => {
  setToast({ message, isError });
  setTimeout(() => {
    setToast((prev) => (prev?.message === message ? null : prev));
  }, 3200);
};



  const [draggedTask, setDraggedTask] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const [draggedColIndex, setDraggedColIndex] = useState(null);
  const [dragOverColIndex, setDragOverColIndex] = useState(null);

  const [editingColId, setEditingColId] = useState(null);
  const [editingColTitle, setEditingColTitle] = useState('');



  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');

  const [labelFilter, setLabelFilter] = useState('all');
  const searchInputRef = useRef(null);

const isFiltering =
  searchQuery.trim() !== '' ||
  priorityFilter !== 'all' ||
  memberFilter !== 'all' ||
  labelFilter !== 'all';



  useEffect(() => {
    const fetchBoardData = async () => {
      try {
        const [boardRes, activityRes] = await Promise.all([
  api.get(`/boards/${boardId}`),
  api.get(`/boards/${boardId}/activities`),
]);
         setBoard(boardRes.data.board);
         setColumns(boardRes.data.columns);
         setTasks(boardRes.data.tasks);
         setActivities(activityRes.data);

      } catch (err) {
        showToast(err.response?.data?.message || 'Failed to load board');
        navigate('/dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchBoardData();

    const socket = io(import.meta.env.VITE_SOCKET_URL, {
      auth: { token: user?.token },
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join_board', boardId);
    });

    socket.on('online_users_updated', (users) => {
      const unique = Array.from(new Map(users.map((u) => [u.userId, u])).values());
      setOnlineUsers(unique);
    });

    socket.on('initial_locks', (locksArray) => {
      const lockMap = {};
      locksArray.forEach((l) => {
        lockMap[l.taskId] = l;
      });
      setLockedCards(lockMap);
    });

    socket.on('card_locked', (lockInfo) => {
      setLockedCards((prev) => ({ ...prev, [lockInfo.taskId]: lockInfo }));
    });

    socket.on('card_unlocked', ({ taskId }) => {
      setLockedCards((prev) => {
        const updated = { ...prev };
        delete updated[taskId];
        return updated;
      });
    });

   socket.on('lock_rejected', ({ taskId, lockedBy, action }) => {
   showToast(`This card is currently being ${action || 'edited'} by ${lockedBy}.`);
   setEditingTask(null);
   setDraggedTask((prev) => (prev?.taskId === taskId ? null : prev));
 });

    socket.on('board_updated', ({ type, payload }) => {
      if (type === 'TASK_CREATED') {
        setTasks((prev) => [...prev, payload.task]);
        setColumns((prev) =>
          prev.map((c) =>
            c._id === payload.columnId
              ? { ...c, taskOrder: [...c.taskOrder, payload.task._id] }
              : c
          )
        );
      } else if (type === 'TASK_UPDATED') {
        setTasks((prev) => prev.map((t) => (t._id === payload._id ? payload : t)));
      } else if (type === 'TASK_DELETED') {
        setTasks((prev) => prev.filter((t) => t._id !== payload.taskId));
        setColumns((prev) =>
          prev.map((c) =>
            c._id === payload.columnId
              ? { ...c, taskOrder: c.taskOrder.filter((id) => id !== payload.taskId) }
              : c
          )
        );
      } else if (type === 'TASK_MOVED') {
        const { taskId, sourceColumnId, destColumnId, destinationIndex } = payload;
        setColumns((prev) =>
          prev.map((col) => {
            if (sourceColumnId === destColumnId && col._id === sourceColumnId) {
              const order = col.taskOrder.filter((id) => id !== taskId);
              order.splice(destinationIndex, 0, taskId);
              return { ...col, taskOrder: order };
            }
            if (col._id === sourceColumnId) {
              return { ...col, taskOrder: col.taskOrder.filter((id) => id !== taskId) };
            }
            if (col._id === destColumnId) {
              const order = col.taskOrder.filter((id) => id !== taskId);
              order.splice(destinationIndex, 0, taskId);
              return { ...col, taskOrder: order };
            }
            return col;
          })
        );
        if (sourceColumnId !== destColumnId) {
          setTasks((prev) =>
            prev.map((t) => (t._id === taskId ? { ...t, columnId: destColumnId } : t))
          );
        }
      } else if (type === 'COLUMN_CREATED') {
        setColumns((prev) => [...prev, payload]);
        setBoard((prev) => ({
          ...prev,
          columnOrder: [...prev.columnOrder, payload._id],
        }));
      } else if (type === 'COLUMN_DELETED') {
        setColumns((prev) => prev.filter((c) => c._id !== payload.columnId));
        setTasks((prev) => prev.filter((t) => t.columnId !== payload.columnId));
        setBoard((prev) => ({
          ...prev,
          columnOrder: prev.columnOrder.filter((id) => id !== payload.columnId),
        }));
      }else if (type === 'COLUMNS_REORDERED') {
     setBoard((prev) => ({ ...prev, columnOrder: payload.columnOrder }));
                                             }else if (type === 'COLUMN_UPDATED') {
     setColumns((prev) =>
       prev.map((c) => (c._id === payload._id ? payload : c))
     );}
    });

    socket.on('activity_added', (newActivity) => {
  setActivities((prev) => [newActivity, ...prev].slice(0, 50));
});


    return () => {
      socket.disconnect();
    };
  }, 
     
  [boardId, navigate, user?.token]);

  // Keyboard shortcuts: '/' focuses search, 'Esc' closes active modal or drawer
useEffect(() => {
  const handleKeyDown = (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === '/' && !isTyping) {
      e.preventDefault();
      searchInputRef.current?.focus();
    } else if (e.key === 'Escape') {
      if (editingTask) handleCloseModal();
      if (showMembersModal) setShowMembersModal(false);
      if (showActivityDrawer) setShowActivityDrawer(false);
    }
  };

  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, [editingTask, showMembersModal, showActivityDrawer]);

  const emitAction = (type, payload) => {
    socketRef.current?.emit('board_action', { boardId, type, payload });
  };

  const handleOpenCard = (task) => {
    if (isViewer) return;
    const lock = lockedCards[task._id];
    if (lock && lock.userId !== user?._id) {
      return showToast(`Locked: ${lock.userName} is currently editing this card.`);
    }
    socketRef.current?.emit('lock_card', { boardId, taskId: task._id });
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditPriority(task.priority);
    setEditAssignee(task.assignee?._id || '');
    setEditDueDate(task.dueDate ? task.dueDate.slice(0, 10) : '');
    setEditLabels(task.labels || []);
    setEditChecklist(task.checklist || []);
    setNewSubtaskText('');

  };

  const handleCloseModal = () => {
    if (editingTask) {
      socketRef.current?.emit('unlock_card', { boardId, taskId: editingTask._id });
      setEditingTask(null);
    }
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!editTitle.trim() || !editingTask) return;
    try {
      const { data: updatedTask } = await api.put(`/tasks/${editingTask._id}`, {
        title: editTitle,
        description: editDesc,
        priority: editPriority,
        assignee: editAssignee || null,
        dueDate: editDueDate || null,
        labels: editLabels,
        checklist: editChecklist,
      });
      setTasks((prev) => prev.map((t) => (t._id === updatedTask._id ? updatedTask : t)));
      emitAction('TASK_UPDATED', updatedTask);
      handleCloseModal();
      showToast('Task updated!');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update task', true);
    }
  };



  //Column related handles

  const handleAddColumn = async (e) => {
    e.preventDefault();
    if (!newColTitle.trim()) return;
    try {
      const { data: createdCol } = await api.post('/columns', {
        title: newColTitle,
        boardId,
      });
      setColumns((prev) => [...prev, createdCol]);
      setBoard((prev) => ({ ...prev, columnOrder: [...prev.columnOrder, createdCol._id] }));
      emitAction('COLUMN_CREATED', createdCol);
      setNewColTitle('');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create column');
    }
  };

const handleDeleteColumn = async (columnId) => {
  if (!window.confirm('Delete this column and all its tasks?')) return;
  const targetCol = columns.find((c) => c._id === columnId);
  try {
    await api.delete(`/columns/${columnId}`);
    setColumns((prev) => prev.filter((c) => c._id !== columnId));
    setTasks((prev) => prev.filter((t) => t.columnId !== columnId));
    setBoard((prev) => ({
      ...prev,
      columnOrder: prev.columnOrder.filter((id) => id !== columnId),
    }));
    emitAction('COLUMN_DELETED', {
      columnId,
      columnTitle: targetCol?.title,
    });
  } catch (err) {
    showToast(err.response?.data?.message || 'Failed to delete column');
  }
};


  const handleRenameColumn = async (columnId) => {
  const trimmedTitle = editingColTitle.trim();
  const originalCol = columns.find((c) => c._id === columnId);

  setEditingColId(null);

  // Skip API call if empty or unchanged
  if (!trimmedTitle || !originalCol || trimmedTitle === originalCol.title) {
    return;
  }

  const previousColumns = columns;
  setColumns((prev) =>
    prev.map((c) => (c._id === columnId ? { ...c, title: trimmedTitle } : c))
  );

  try {
    const { data: updatedCol } = await api.put(`/columns/${columnId}`, {
      title: trimmedTitle,
    });
    setColumns((prev) =>
      prev.map((c) => (c._id === columnId ? updatedCol : c))
    );
    emitAction('COLUMN_UPDATED', updatedCol);
  } catch (err) {
    setColumns(previousColumns);
    showToast(err.response?.data?.message || 'Failed to rename column');
  }
};


  const handleAddTask = async (e, columnId) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    try {
      const { data: createdTask } = await api.post('/tasks', {
        title: newTaskTitle,
        boardId,
        columnId,
        priority: newTaskPriority,
      });
      setTasks((prev) => [...prev, createdTask]);
      setColumns((prev) =>
        prev.map((col) =>
          col._id === columnId
            ? { ...col, taskOrder: [...col.taskOrder, createdTask._id] }
            : col
        )
      );
      emitAction('TASK_CREATED', { task: createdTask, columnId });
      setNewTaskTitle('');
      setActiveTaskCol(null);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create task');
    }
  };
const handleDeleteTask = async (e, taskId, columnId) => {
  e.stopPropagation();
  const lock = lockedCards[taskId];
  if (lock && lock.userId !== user?._id) {
    return showToast(`Cannot delete: ${lock.userName} is currently editing this card.`);
  }
  if (!window.confirm('Are you sure you want to delete this task card?')) {
    return;
  }
  const targetTask = tasks.find((t) => t._id === taskId);
  try {
    await api.delete(`/tasks/${taskId}`);
    setTasks((prev) => prev.filter((t) => t._id !== taskId));
    setColumns((prev) =>
      prev.map((col) =>
        col._id === columnId
          ? { ...col, taskOrder: col.taskOrder.filter((id) => id !== taskId) }
          : col
      )
    );
    emitAction('TASK_DELETED', {
      taskId,
      columnId,
      taskTitle: targetTask?.title,
    });
  } catch (err) {
    showToast(err.response?.data?.message || 'Failed to delete task');
  }
};


 const handleInvite = async (e) => {
  e.preventDefault();
  if (!inviteEmail.trim()) return;
  try {
    const { data: updatedBoard } = await api.post(`/boards/${boardId}/members`, {
      email: inviteEmail,
      role: inviteRole,
    });
    setBoard(updatedBoard);
    setInviteEmail('');
    setInviteRole('editor');
    showToast('Member invited successfully!');
  } catch (err) {
    showToast(err.response?.data?.message || 'Could not invite member');
  }
};

const handleChangeRole = async (targetUserId, newRole) => {
  try {
    const { data: updatedBoard } = await api.patch(
      `/boards/${boardId}/members/${targetUserId}`,
      { role: newRole }
    );
    setBoard(updatedBoard);
  } catch (err) {
    showToast(err.response?.data?.message || 'Failed to update role');
  }
};

const handleRemoveMember = async (targetUserId) => {
  if (!window.confirm('Remove this member from the board?')) return;
  try {
    const { data: updatedBoard } = await api.delete(
      `/boards/${boardId}/members/${targetUserId}`
    );
    setBoard(updatedBoard);
  } catch (err) {
    showToast(err.response?.data?.message || 'Failed to remove member');
  }
};

const handleClearActivities = async () => {
  if (!window.confirm('Clear all activity history for this board?')) return;
  try {
    await api.delete(`/boards/${boardId}/activities`);
    setActivities([]);
    showToast('Activity log cleared');
  } catch (err) {
    showToast(err.response?.data?.message || 'Failed to clear log', true);
  }
};


  const handleDragStart = (e, taskId, sourceColId, sourceIndex) => {
    const lock = lockedCards[taskId];
    if (lock && lock.userId !== user?._id) {
      e.preventDefault();
      return showToast(`Cannot move: ${lock.userName} is currently editing this card.`);
    }
    socketRef.current?.emit('lock_card', { boardId, taskId, action: 'moving' });
    setDraggedTask({ taskId, sourceColId, sourceIndex });
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnColumn = (e, destColId, destIndex) => {
    e.preventDefault();
    setDragOverCol(null);
    if (!draggedTask) return;

    const { taskId, sourceColId, sourceIndex } = draggedTask;
    setDraggedTask(null);
    socketRef.current?.emit('unlock_card', { boardId, taskId });

    const targetIndex = destIndex !== undefined ? destIndex : 0;
    if (sourceColId === destColId && sourceIndex === targetIndex) return;

    const previousColumns = columns;
    const previousTasks = tasks;

    if (sourceColId === destColId) {
      setColumns((prevCols) =>
        prevCols.map((col) => {
          if (col._id !== sourceColId) return col;
          const validIds = col.taskOrder.filter((id) =>
            tasks.some((t) => t._id === id)
          );
          validIds.splice(sourceIndex, 1);
          validIds.splice(targetIndex, 0, taskId);
          return { ...col, taskOrder: validIds };
        })
      );
    } else {
      setColumns((prevCols) =>
        prevCols.map((col) => {
          if (col._id === sourceColId) {
            return {
              ...col,
              taskOrder: col.taskOrder.filter((id) => id !== taskId),
            };
          }
          if (col._id === destColId) {
            const validIds = col.taskOrder.filter(
              (id) => id !== taskId && tasks.some((t) => t._id === id)
            );
            validIds.splice(targetIndex, 0, taskId);
            return { ...col, taskOrder: validIds };
          }
          return col;
        })
      );

      setTasks((prevTasks) =>
        prevTasks.map((t) =>
          t._id === taskId ? { ...t, columnId: destColId } : t
        )
      );
    }

      const movedTask = tasks.find((t) => t._id === taskId);
    const sourceCol = columns.find((c) => c._id === sourceColId);
    const destCol = columns.find((c) => c._id === destColId);

    const movePayload = {
      taskId,
       taskTitle: movedTask?.title,
  sourceColumnId: sourceColId,
  sourceColumnTitle: sourceCol?.title,
  destColumnId: destColId,
  destColumnTitle: destCol?.title,
  destinationIndex: targetIndex,
    };

    api
      .patch('/tasks/move', movePayload)
      .then(() => emitAction('TASK_MOVED', movePayload))
      .catch((err) => {
        setColumns(previousColumns);
        setTasks(previousTasks);
        showToast(err.response?.data?.message || 'Failed to move card');
      });
  };
  const handleColumnDrop = (e, destIndex) => {
  e.preventDefault();
  setDragOverColIndex(null);
  if (draggedColIndex === null || draggedColIndex === destIndex) {
    setDraggedColIndex(null);
    return;
  }

  const previousOrder = board.columnOrder;
  const newOrder = Array.from(orderedColumns.map((c) => c._id));
  const [movedColId] = newOrder.splice(draggedColIndex, 1);
  newOrder.splice(destIndex, 0, movedColId);

  setDraggedColIndex(null);
  setBoard((prev) => ({ ...prev, columnOrder: newOrder }));

  api
    .patch(`/boards/${boardId}/reorder-columns`, { columnOrder: newOrder })
    .then(() => emitAction('COLUMNS_REORDERED', { columnOrder: newOrder }))
    .catch((err) => {
      setBoard((prev) => ({ ...prev, columnOrder: previousOrder }));
      showToast(err.response?.data?.message || 'Failed to reorder columns');
    });
};

  if (loading) {
    return (
      <div className="board-page" style={{ padding: '2rem' }}>
        Loading board...
      </div>
    );
  }
  if (!board) return null;

  const orderedColumns = board.columnOrder
    .map((colId) => columns.find((c) => c._id === colId))
    .filter(Boolean);

  return (
    <div className="board-page">
     <header className="board-header">
     <div className="board-header-left">
       <button onClick={() => navigate('/dashboard')} className="board-back-btn">
         <ArrowLeft size={15} /> Boards
       </button>
       <h2 className="board-title">{board.title}</h2>

       <div className="online-users-bar">
         {onlineUsers.map((u) => (
           <span key={u.userId} className="online-badge">
             <span className="online-dot" />
             {u.userId === user?._id ? `${u.name} (You)` : u.name}
           </span>
         ))}
       </div>
     </div>

        <div className="board-header-actions">
          <button
            type="button"
            onClick={() => setShowActivityDrawer(true)}
            className="board-back-btn"
          >
            <History size={15} /> Activity
          </button>

          <button
            type="button"
            onClick={() => setShowMembersModal(true)}
            className="board-back-btn"
          >
            <Users size={15} /> Members ({board.members?.length || 1})
          </button>

          {isViewer ? (
            <span className="viewer-badge">View Only</span>
          ) : (
            <form onSubmit={handleAddColumn} className="board-invite-form">
              <input
                type="text"
                placeholder="+ New column title..."
                value={newColTitle}
                onChange={(e) => setNewColTitle(e.target.value)}
                className="board-mini-input"
              />
              <button type="submit" className="board-pill-btn">
                <Plus size={15} /> Add Column
              </button>
            </form>
          )}

          {isCurrentUserAdmin && (
            <form onSubmit={handleInvite} className="board-invite-form">
              <input
                type="email"
                placeholder="Invite by email..."
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="board-mini-input"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="filter-select"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
                <option value="admin">Admin</option>
              </select>
              <button type="submit" className="board-pill-btn">
                <UserPlus size={15} /> Invite
              </button>
            </form>
          )}
        </div>

   </header>

          
       {/* Search & Priority/Member/Label Filter Bar */}
      <div className="filter-toolbar">
        <div className="filter-group">
          <div className="search-box">
            <Search size={15} className="search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search cards... (press /)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>

          {['all', 'high', 'medium', 'low'].map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setPriorityFilter(level)}
              className={`filter-pill ${
                priorityFilter === level ? 'filter-pill-active' : ''
              }`}
            >
              {level === 'all'
                ? 'All Priorities'
                : `${level[0].toUpperCase() + level.slice(1)}`}
            </button>
          ))}

          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Members</option>
            <option value="unassigned">Unassigned</option>
            {board.members?.map((m) => (
              <option key={m.user._id} value={m.user._id}>
                {m.user.name}
              </option>
            ))}
          </select>

          <select
            value={labelFilter}
            onChange={(e) => setLabelFilter(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Labels</option>
            {AVAILABLE_LABELS.map((lbl) => (
              <option key={lbl} value={lbl}>
                {lbl}
              </option>
            ))}
          </select>

          {isFiltering && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPriorityFilter('all');
                setMemberFilter('all');
                setLabelFilter('all');
              }}
              className="filter-pill"
            >
              Clear Filters
            </button>
          )}
        </div>

        {isFiltering && (
          <span className="filter-warning">
            Filtering active — clear filters to drag & reorder cards
          </span>
        )}
      </div>



      <div className="board-columns-wrapper">
             {orderedColumns.map((col, colIndex) => {
       const colTasks = col.taskOrder
         .map((taskId) => tasks.find((t) => t._id === taskId))
         .filter(Boolean)
         .filter((task) => {
           const matchesSearch =
             task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
             (task.description || '').toLowerCase().includes(searchQuery.toLowerCase());
           const matchesPriority =
             priorityFilter === 'all' || task.priority === priorityFilter;
           const matchesMember =
             memberFilter === 'all' ||
             (memberFilter === 'unassigned' && !task.assignee) ||
             task.assignee?._id === memberFilter;
            const matchesLabel = labelFilter === 'all' || (task.labels && task.labels.includes(labelFilter));

           return matchesSearch && matchesPriority && matchesMember && matchesLabel;
         });

       return (
         <div
           key={col._id}
           className={`kanban-column ${
             dragOverColIndex === colIndex ? 'kanban-column-drop-target' : ''
           }`}
           onDragOver={(e) => {
             e.preventDefault();
             if (draggedTask) {
               setDragOverCol(col._id);
             } else if (draggedColIndex !== null) {
               setDragOverColIndex(colIndex);
             }
           }}
           onDragLeave={() => {
             setDragOverCol(null);
             setDragOverColIndex(null);
           }}
           onDrop={(e) => {
             if (draggedTask) {
               handleDropOnColumn(e, col._id, colTasks.length);
             } else if (draggedColIndex !== null) {
               handleColumnDrop(e, colIndex);
             }
           }}
         >
                              <div
                draggable={!isFiltering && !isViewer && editingColId !== col._id}
                onDragStart={(e) => {
                  e.stopPropagation();
                  setDraggedColIndex(colIndex);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => {
                  setDraggedColIndex(null);
                  setDragOverColIndex(null);
                }}
                className="column-header column-header-draggable"
              >
                {editingColId === col._id ? (
                  <input
                    type="text"
                    value={editingColTitle}
                    onChange={(e) => setEditingColTitle(e.target.value)}
                    onBlur={() => handleRenameColumn(col._id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleRenameColumn(col._id);
                      } else if (e.key === 'Escape') {
                        setEditingColId(null);
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    autoFocus
                    className="column-rename-input"
                  />
                ) : (
                  <h3
                    className="column-title"
                    onDoubleClick={() => {
                      if (isViewer) return;
                      setEditingColId(col._id);
                      setEditingColTitle(col.title);
                    }}
                    title={isViewer ? col.title : 'Double-click to rename'}
                  >
                    {!isViewer && (
                      <GripVertical size={15} style={{ color: '#5c756a' }} />
                    )}
                    {col.title}
                    <span className="column-count">{colTasks.length}</span>
                  </h3>
                )}

                {!isViewer && (
                  <button
                    onClick={() => handleDeleteColumn(col._id)}
                    className="icon-btn"
                    title="Delete column"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>

        <div
                className={`task-list ${
                  dragOverCol === col._id ? 'task-list-dragging-over' : ''
                }`}
              >
                {colTasks.map((task, index) => {
                  const lock = lockedCards[task._id];
                  const isLockedByOther = lock && lock.userId !== user?._id;
                  const isBeingDragged = draggedTask?.taskId === task._id;

                  return (
                               <div
                      key={task._id}
                      draggable={!isLockedByOther && !isFiltering && !isViewer}
                      onDragStart={(e) => handleDragStart(e, task._id, col._id, index)}
                      onDragEnd={() => {
                        if (draggedTask) {
                          socketRef.current?.emit('unlock_card', {
                            boardId,
                            taskId: draggedTask.taskId,
                          });
                        }
                        setDraggedTask(null);
                        setDragOverCol(null);
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.stopPropagation();
                        handleDropOnColumn(e, col._id, index);
                      }}
                      className={`task-card ${
                        isLockedByOther ? 'task-card-locked' : ''
                      } ${isBeingDragged ? 'task-card-dragging' : ''}`}
                      style={{ opacity: isBeingDragged ? 0.45 : 1 }}
                    >
                      {isLockedByOther && (
                        <div className="lock-banner">
                          <Lock size={12} /> {lock.userName} is {lock.action || 'editing'}...
                        </div>
                      )}

                      {task.labels?.length > 0 && (
  <div className="card-labels-row">
    {task.labels.map((lbl) => (
      <span key={lbl} className={`label-chip label-${lbl}`}>
        {lbl}
      </span>
    ))}
  </div>
)}


                      <div className="task-card-top">
                        <p className="task-title">{task.title}</p>

                        {!isViewer && (
                          <div style={{ display: 'flex', gap: '4px' }}>
                            {!isLockedByOther && (
                              <button
                                type="button"
                                onClick={() => handleOpenCard(task)}
                                className="icon-btn"
                                title="Edit card"
                              >
                                <Pencil size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => handleDeleteTask(e, task._id, col._id)}
                              className="icon-btn"
                              title="Delete card"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>

                      {task.description && (
                        <p className="task-desc">{task.description}</p>
                      )}

                      <div className="task-card-footer">
                        <div className="task-badges-left">
                          <span className={`priority-badge priority-${task.priority}`}>
                            {task.priority}
                          </span>

                          {task.dueDate && (() => {
                            const due = new Date(task.dueDate);
                            const today = new Date();
                            today.setHours(0, 0, 0, 0);
                            const isOverdue = due < today;

                            return (
                              <span
                                className={`due-badge ${isOverdue ? 'due-badge-overdue' : ''}`}
                                title={isOverdue ? 'Overdue' : 'Due date'}
                              >
                                <Calendar size={11} />
                                {due.toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </span>
                            );
                          })()}

                          {task.checklist?.length > 0 && (() => {
                           const doneCount = task.checklist.filter((i) => i.completed).length;
                           const totalCount = task.checklist.length;
                           const allDone = doneCount === totalCount;
                          return (
                          <span className={`checklist-badge ${allDone ? 'checklist-badge-done' : ''}`}>
                          <CheckSquare size={11} /> {doneCount}/{totalCount}
                          </span>
                            );
                            })()}

                        </div>

                        {task.assignee && (
                          <span
                            className="assignee-chip"
                            title={`Assigned to ${task.assignee.name}`}
                          >
                            <span className="assignee-avatar">
                              {task.assignee.name?.[0] || '?'}
                            </span>
                            {task.assignee.name.split(' ')[0]}
                          </span>
                        )}
                      </div>
                    </div>

                  );
                })}
              </div>
              {activeTaskCol === col._id ? (
                <form onSubmit={(e) => handleAddTask(e, col._id)} className="add-task-form">
                  <input
                    type="text"
                    placeholder="Card title..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    autoFocus
                    className="add-task-input"
                  />
                  <div className="add-task-actions">
                    <select
                      value={newTaskPriority}
                      onChange={(e) => setNewTaskPriority(e.target.value)}
                      className="add-task-input"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                    <button type="submit" className="board-pill-btn">
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTaskCol(null)}
                      className="board-back-btn"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  onClick={() => {
                    setActiveTaskCol(col._id);
                    setNewTaskTitle('');
                  }}
                  className="add-card-trigger"
                >
                  <Plus size={15} /> Add Card
                </button>
              )}
            </div>
          );
        })}

   
      </div>

      {editingTask && (
        <div onClick={handleCloseModal} className="modal-backdrop">
          <form
            onSubmit={handleSaveTask}
            onClick={(e) => e.stopPropagation()}
            className="modal-glass-card"
          >
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Edit Task</h3>
              <button type="button" onClick={handleCloseModal} className="icon-btn">
                <X size={18} />
              </button>
            </div>

            <input
              type="text"
              placeholder="Task title"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              required
              className="add-task-input"
            />

            <textarea
              placeholder="Add a detailed description..."
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="modal-textarea"
            />

            <select
              value={editPriority}
              onChange={(e) => setEditPriority(e.target.value)}
              className="add-task-input"
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
            </select>

            <label className="modal-label">Assignee</label>
                 <select
  value={editAssignee}
  onChange={(e) => setEditAssignee(e.target.value)}
  className="add-task-input"
>
  <option value="">Unassigned</option>
  {board.members?.map((m) => (
    <option key={m.user._id} value={m.user._id}>
      {m.user.name} ({m.role})
    </option>
  ))}
</select>

<label className="modal-label">Due Date</label>
<input
  type="date"
  value={editDueDate}
  onChange={(e) => setEditDueDate(e.target.value)}
  className="add-task-input"
/>

  <label className="modal-label">Labels</label>
<div className="label-picker-grid">
  {AVAILABLE_LABELS.map((lbl) => {
    const isSelected = editLabels.includes(lbl);
    return (
      <button
        key={lbl}
        type="button"
        onClick={() =>
          setEditLabels((prev) =>
            isSelected ? prev.filter((l) => l !== lbl) : [...prev, lbl]
          )
        }
        className={`label-toggle-btn label-${lbl} ${isSelected ? 'selected' : ''}`}
      >
        {isSelected ? `✓ ${lbl}` : lbl}
      </button>
    );
  })}
</div>

<label className="modal-label">
  Checklist ({editChecklist.filter((i) => i.completed).length}/{editChecklist.length})
</label>
<div className="checklist-editor">
  {editChecklist.map((item, idx) => (
    <div key={idx} className="checklist-row">
      <label className="checklist-row-left">
        <input
          type="checkbox"
          checked={item.completed}
          onChange={() =>
            setEditChecklist((prev) =>
              prev.map((sub, i) =>
                i === idx ? { ...sub, completed: !sub.completed } : sub
              )
            )
          }
        />
        <span className={item.completed ? 'checklist-done-text' : ''}>
          {item.text}
        </span>
      </label>
      <button
        type="button"
        onClick={() =>
          setEditChecklist((prev) => prev.filter((_, i) => i !== idx))
        }
        className="icon-btn"
      >
        <X size={13} />
      </button>
    </div>
  ))}
</div>

<div style={{ display: 'flex', gap: '6px' }}>
  <input
    type="text"
    placeholder="Add subtask..."
    value={newSubtaskText}
    onChange={(e) => setNewSubtaskText(e.target.value)}
    onKeyDown={(e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!newSubtaskText.trim()) return;
        setEditChecklist((prev) => [
          ...prev,
          { text: newSubtaskText.trim(), completed: false },
        ]);
        setNewSubtaskText('');
      }
    }}
    className="add-task-input"
    style={{ flex: 1 }}
  />
  <button
    type="button"
    onClick={() => {
      if (!newSubtaskText.trim()) return;
      setEditChecklist((prev) => [
        ...prev,
        { text: newSubtaskText.trim(), completed: false },
      ]);
      setNewSubtaskText('');
    }}
    className="board-back-btn"
  >
    Add
  </button>
</div>



            <div className="modal-actions">
              <button type="button" onClick={handleCloseModal} className="board-back-btn">
                Cancel
              </button>
              <button type="submit" className="board-pill-btn">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {showMembersModal && (
  <div onClick={() => setShowMembersModal(false)} className="modal-backdrop">
    <div
      onClick={(e) => e.stopPropagation()}
      className="modal-glass-card"
    >
      <div className="modal-header">
        <h3 style={{ margin: 0 }}>Board Members & Roles</h3>
        <button
          type="button"
          onClick={() => setShowMembersModal(false)}
          className="icon-btn"
        >
          <X size={18} />
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {board.members?.map((m) => {
          const isBoardOwner = board.owner?._id === m.user._id;
          return (
            <div
              key={m.user._id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 10px',
                borderRadius: '10px',
                background: 'rgba(255,255,255,0.6)',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: '13.5px' }}>
                  {m.user.name} {isBoardOwner && '(Owner)'}
                </div>
                <div style={{ fontSize: '12px', color: '#4a6358' }}>
                  {m.user.email}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {isCurrentUserAdmin && !isBoardOwner ? (
                  <>
                    <select
                      value={m.role}
                      onChange={(e) => handleChangeRole(m.user._id, e.target.value)}
                      className="filter-select"
                    >
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.user._id)}
                      className="icon-btn"
                      title="Remove member"
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                ) : (
                  <span className="priority-badge priority-low">
                    {m.role}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </div>
)}

{showActivityDrawer && (
  <div
    onClick={() => setShowActivityDrawer(false)}
    className="activity-drawer-backdrop"
  >
    <aside
      onClick={(e) => e.stopPropagation()}
      className="activity-drawer"
    >
     <div className="modal-header">
  <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
    <History size={18} /> Live Activity Log
  </h3>
  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
    {isCurrentUserAdmin && activities.length > 0 && (
      <button
        type="button"
        onClick={handleClearActivities}
        className="board-back-btn"
        style={{ padding: '4px 10px', fontSize: '12px', color: '#dc2626' }}
      >
        Clear
      </button>
    )}
    <button
      type="button"
      onClick={() => setShowActivityDrawer(false)}
      className="icon-btn"
    >
      <X size={18} />
    </button>
  </div>
</div>


      {activities.length === 0 ? (
        <p style={{ color: '#64748b', fontSize: '13.5px' }}>
          No activity recorded yet. Move or edit a card to see live updates!
        </p>
      ) : (
        <div className="activity-list">
          {activities.map((item) => (
            <div key={item._id} className="activity-item">
              <strong>{item.user?.name || 'Someone'}</strong> {item.action}
              <span className="activity-time">
                {new Date(item.createdAt).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          ))}
        </div>
      )}
    </aside>
  </div>
)}

   {toast && (
     <div className="toast-container">
       <div className={`toast-item ${toast.isError ? 'toast-error' : ''}`}>
         {toast.message}
       </div>
     </div>
   )}



    </div>
  );
}
