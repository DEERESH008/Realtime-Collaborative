import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { ArrowLeft, Plus, Trash2, UserPlus, Lock, X, Pencil ,Search ,GripVertical} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import '../styles/board.css';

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

  const [newColTitle, setNewColTitle] = useState('');
  const [activeTaskCol, setActiveTaskCol] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('medium');
  const [inviteEmail, setInviteEmail] = useState('');

  const [draggedTask, setDraggedTask] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const [draggedColIndex, setDraggedColIndex] = useState(null);
  const [dragOverColIndex, setDragOverColIndex] = useState(null);


  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');

const isFiltering =
  searchQuery.trim() !== '' || priorityFilter !== 'all' || memberFilter !== 'all';

  useEffect(() => {
    const fetchBoardData = async () => {
      try {
        const { data } = await api.get(`/boards/${boardId}`);
        setBoard(data.board);
        setColumns(data.columns);
        setTasks(data.tasks);
      } catch (err) {
        alert(err.response?.data?.message || 'Failed to load board');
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

    socket.on('lock_rejected', ({ lockedBy }) => {
      alert(`This card is currently being edited by ${lockedBy}.`);
      setEditingTask(null);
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
   }
    });

    return () => {
      socket.disconnect();
    };
  }, [boardId, navigate, user?.token]);
  const emitAction = (type, payload) => {
    socketRef.current?.emit('board_action', { boardId, type, payload });
  };

  const handleOpenCard = (task) => {
    const lock = lockedCards[task._id];
    if (lock && lock.userId !== user?._id) {
      return alert(`Locked: ${lock.userName} is currently editing this card.`);
    }
    socketRef.current?.emit('lock_card', { boardId, taskId: task._id });
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditPriority(task.priority);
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
      });
      setTasks((prev) => prev.map((t) => (t._id === updatedTask._id ? updatedTask : t)));
      emitAction('TASK_UPDATED', updatedTask);
      handleCloseModal();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update task');
    }
  };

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
      alert(err.response?.data?.message || 'Failed to create column');
    }
  };

  const handleDeleteColumn = async (columnId) => {
    if (!window.confirm('Delete this column and all its tasks?')) return;
    try {
      await api.delete(`/columns/${columnId}`);
      setColumns((prev) => prev.filter((c) => c._id !== columnId));
      setTasks((prev) => prev.filter((t) => t.columnId !== columnId));
      setBoard((prev) => ({
        ...prev,
        columnOrder: prev.columnOrder.filter((id) => id !== columnId),
      }));
      emitAction('COLUMN_DELETED', { columnId });
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete column');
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
      alert(err.response?.data?.message || 'Failed to create task');
    }
  };

  const handleDeleteTask = async (e, taskId, columnId) => {
    e.stopPropagation();
    const lock = lockedCards[taskId];
    if (lock && lock.userId !== user?._id) {
      return alert(`Cannot delete: ${lock.userName} is currently editing this card.`);
    }
    if (!window.confirm('Are you sure you want to delete this task card?')) {
      return;
    }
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
      emitAction('TASK_DELETED', { taskId, columnId });
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete task');
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    try {
      const { data: updatedBoard } = await api.post(`/boards/${boardId}/members`, {
        email: inviteEmail,
        role: 'editor',
      });
      setBoard(updatedBoard);
      setInviteEmail('');
      alert('Member invited successfully!');
    } catch (err) {
      alert(err.response?.data?.message || 'Could not invite member');
    }
  };
  const handleDragStart = (e, taskId, sourceColId, sourceIndex) => {
    const lock = lockedCards[taskId];
    if (lock && lock.userId !== user?._id) {
      e.preventDefault();
      return alert(`Cannot move: ${lock.userName} is currently editing this card.`);
    }
    setDraggedTask({ taskId, sourceColId, sourceIndex });
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnColumn = (e, destColId, destIndex) => {
    e.preventDefault();
    setDragOverCol(null);
    if (!draggedTask) return;

    const { taskId, sourceColId, sourceIndex } = draggedTask;
    setDraggedTask(null);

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

    const movePayload = {
      taskId,
      sourceColumnId: sourceColId,
      destColumnId: destColId,
      destinationIndex: targetIndex,
    };

    api
      .patch('/tasks/move', movePayload)
      .then(() => emitAction('TASK_MOVED', movePayload))
      .catch((err) => {
        setColumns(previousColumns);
        setTasks(previousTasks);
        alert(err.response?.data?.message || 'Failed to move card');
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
      alert(err.response?.data?.message || 'Failed to reorder columns');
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

       <form onSubmit={handleInvite} className="board-invite-form">
         <input
           type="email"
           placeholder="Invite teammate by email..."
           value={inviteEmail}
           onChange={(e) => setInviteEmail(e.target.value)}
           className="board-mini-input"
         />
         <button type="submit" className="board-pill-btn">
           <UserPlus size={15} /> Invite
         </button>
       </form>
     </div>
   </header>

            {/* Search & Priority/Member Filter Bar */}
      <div className="filter-toolbar">
        <div className="filter-group">
          <div className="search-box">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              placeholder="Search cards..."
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

          {isFiltering && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPriorityFilter('all');
                setMemberFilter('all');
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

           return matchesSearch && matchesPriority && matchesMember;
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
             draggable={!isFiltering}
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
             <h3 className="column-title">
               <GripVertical size={15} style={{ color: '#5c756a' }} />
               {col.title}
               <span className="column-count">{colTasks.length}</span>
             </h3>
             <button
               onClick={() => handleDeleteColumn(col._id)}
               className="icon-btn"
               title="Delete column"
             >
               <Trash2 size={15} />
             </button>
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
                      draggable={!isLockedByOther}
                      onDragStart={(e) => handleDragStart(e, task._id, col._id, index)}
                      onDragEnd={() => {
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
                          <Lock size={12} /> {lock.userName} is editing...
                        </div>
                      )}

                      <div className="task-card-top">
                        <p className="task-title">{task.title}</p>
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
                      </div>

                      {task.description && (
                        <p className="task-desc">{task.description}</p>
                      )}

                      <span className={`priority-badge priority-${task.priority}`}>
                        {task.priority}
                      </span>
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
    </div>
  );
}
