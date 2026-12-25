import Activity from '../models/Activity.js';

// In-memory stores for fast real-time state
// activeLocks: taskId -> { taskId, userId, userName, socketId, boardId }
const activeLocks = new Map();

// boardUsers: boardId -> Map(socketId -> { userId, name })
const boardUsers = new Map();

const setupSocket = (io) => {
  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.user.name} (${socket.id})`);

    // 1. JOIN BOARD ROOM & TRACK ONLINE PRESENCE
    socket.on('join_board', (boardId) => {
      // Leave any previous board room if switching boards on the same socket
      if (socket.currentBoardId && socket.currentBoardId !== boardId) {
        const oldBoardId = socket.currentBoardId;
        socket.leave(`board:${oldBoardId}`);
        if (boardUsers.has(oldBoardId)) {
          boardUsers.get(oldBoardId).delete(socket.id);
          io.to(`board:${oldBoardId}`).emit(
            'online_users_updated',
            Array.from(boardUsers.get(oldBoardId).values())
          );
        }
      }

      socket.join(`board:${boardId}`);
      socket.currentBoardId = boardId;

      if (!boardUsers.has(boardId)) {
        boardUsers.set(boardId, new Map());
      }
      boardUsers.get(boardId).set(socket.id, {
        userId: socket.user._id.toString(),
        name: socket.user.name,
      });

      const onlineList = Array.from(boardUsers.get(boardId).values());
      io.to(`board:${boardId}`).emit('online_users_updated', onlineList);

      const currentBoardLocks = Array.from(activeLocks.values()).filter(
        (lock) => lock.boardId === boardId
      );
      socket.emit('initial_locks', currentBoardLocks);
    });


    // 2. BROADCAST BOARD CHANGES & RECORD LIVE ACTIVITY LOG
    socket.on('board_action', async ({ boardId, type, payload }) => {
      // Broadcast board state change to everyone EXCEPT sender
      socket.to(`board:${boardId}`).emit('board_updated', { type, payload });

      // Save & broadcast human-readable activity log to EVERYONE in room
      const actionText = formatActivityText(type, payload);
      if (actionText) {
        try {
          const activity = await Activity.create({
            boardId,
            user: socket.user._id,
            action: actionText,
          });
          const populatedActivity = await activity.populate('user', 'name email');
          io.to(`board:${boardId}`).emit('activity_added', populatedActivity);
        } catch (err) {
          console.error('Failed to log activity:', err.message);
        }
      }
    });


    // 3. LIVE CARD LOCKING (Your Unique Feature)
      // 3. LIVE CARD LOCKING (Edit Modal & Drag-Time Locking)
    socket.on('lock_card', ({ boardId, taskId, action = 'editing' }) => {
      const existingLock = activeLocks.get(taskId);

      // If locked by someone else, reject the lock request
      if (existingLock && existingLock.userId !== socket.user._id.toString()) {
        return socket.emit('lock_rejected', {
          taskId,
          lockedBy: existingLock.userName,
          action: existingLock.action,
        });
      }

      const lockInfo = {
        taskId,
        boardId,
        userId: socket.user._id.toString(),
        userName: socket.user.name,
        socketId: socket.id,
        action,
      };

      activeLocks.set(taskId, lockInfo);

      // Notify everyone in the board room that this card is now locked
      io.to(`board:${boardId}`).emit('card_locked', lockInfo);
    });


    // 4. MANUAL CARD UNLOCK (When user closes the edit modal)
    socket.on('unlock_card', ({ boardId, taskId }) => {
      const existingLock = activeLocks.get(taskId);

      // Only the user who holds the lock can release it
      if (existingLock && existingLock.socketId === socket.id) {
        activeLocks.delete(taskId);
        io.to(`board:${boardId}`).emit('card_unlocked', { taskId });
      }
    });

    // 5. AUTOMATIC CLEANUP ON DISCONNECT / TAB CLOSE
    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.user.name} (${socket.id})`);

      // Release any card locks held by this disconnected socket
      for (const [taskId, lock] of activeLocks.entries()) {
        if (lock.socketId === socket.id) {
          activeLocks.delete(taskId);
          io.to(`board:${lock.boardId}`).emit('card_unlocked', { taskId });
        }
      }

      // Remove user from board presence list
      const boardId = socket.currentBoardId;
      if (boardId && boardUsers.has(boardId)) {
        boardUsers.get(boardId).delete(socket.id);
        const onlineList = Array.from(boardUsers.get(boardId).values());
        io.to(`board:${boardId}`).emit('online_users_updated', onlineList);
      }
    });
  });
};

// Helper to turn board_action events into readable audit descriptions
const formatActivityText = (type, payload) => {
  switch (type) {
    case 'TASK_CREATED':
      return `created card "${payload.task?.title}"`;
    case 'TASK_UPDATED':
      return `updated card "${payload.title}"`;
    case 'TASK_DELETED':
      return `deleted card "${payload.taskTitle || 'a task'}"`;
    case 'TASK_MOVED':
      return payload.sourceColumnId === payload.destColumnId
        ? `reordered "${payload.taskTitle}" in ${payload.destColumnTitle}`
        : `moved "${payload.taskTitle}" from ${payload.sourceColumnTitle} to ${payload.destColumnTitle}`;
    case 'COLUMN_CREATED':
      return `added column "${payload.title}"`;
    case 'COLUMN_UPDATED':
      return `renamed column to "${payload.title}"`;
    case 'COLUMN_DELETED':
      return `deleted column "${payload.columnTitle || 'a column'}"`;
    default:
      return null;
  }
};


export default setupSocket;
