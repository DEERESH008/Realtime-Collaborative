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


    // 2. BROADCAST BOARD CHANGES (Tasks & Columns)
    socket.on('board_action', ({ boardId, type, payload }) => {
      // Broadcast to everyone in the room EXCEPT the sender
      socket.to(`board:${boardId}`).emit('board_updated', { type, payload });
    });

    // 3. LIVE CARD LOCKING (Your Unique Feature)
    socket.on('lock_card', ({ boardId, taskId }) => {
      const existingLock = activeLocks.get(taskId);

      // If locked by someone else, reject the lock request
      if (existingLock && existingLock.userId !== socket.user._id.toString()) {
        return socket.emit('lock_rejected', {
          taskId,
          lockedBy: existingLock.userName,
        });
      }

      const lockInfo = {
        taskId,
        boardId,
        userId: socket.user._id.toString(),
        userName: socket.user.name,
        socketId: socket.id,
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

export default setupSocket;
