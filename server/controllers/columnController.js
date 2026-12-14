
import Board from '../models/Board.js';
import Column from '../models/Column.js';
import Task from '../models/Task.js';


// Helper function to verify the user is an admin or editor on the board
const checkBoardEditorAccess = async (boardId, userId) => {
  const board = await Board.findById(boardId);
  if (!board) return { error: 'Board not found', status: 404 };

  const member = board.members.find(
    (m) => m.user.toString() === userId.toString()
  );

  if (!member || member.role === 'viewer') {
    return { error: 'Access denied: Insufficient permissions', status: 403 };
  }

  return { board };
};


// @desc    Create a new column in a board
// @route   POST /api/columns

export const createColumn = async (req, res) => {
  try {
    const { title, boardId } = req.body;

    if (!title || !boardId) {
      return res.status(400).json({ message: 'Title and boardId are required' });
    }

    const board = await Board.findById(boardId);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    // Check if user is an admin or editor on this board (block viewers)
    const member = board.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );

    if (!member || member.role === 'viewer') {
      return res.status(403).json({ message: 'Access denied: Insufficient permissions' });
    }

    // 1. Create the new column
    const column = await Column.create({ title, boardId });

    // 2. Push the new column's _id into board.columnOrder
    await Board.findByIdAndUpdate(boardId, {
      $push: { columnOrder: column._id },
    });

    res.status(201).json(column);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Rename a column
// @route   PUT /api/columns/:id
export const updateColumn = async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) {
      return res.status(400).json({ message: 'New column title is required' });
    }

    const column = await Column.findById(req.params.id);
    if (!column) {
      return res.status(404).json({ message: 'Column not found' });
    }

    const access = await checkBoardEditorAccess(column.boardId, req.user._id);
    if (access.error) {
      return res.status(access.status).json({ message: access.error });
    }

    column.title = title;
    await column.save();

    res.json(column);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a column, its tasks, and remove it from board.columnOrder
// @route   DELETE /api/columns/:id
export const deleteColumn = async (req, res) => {
  try {
    const column = await Column.findById(req.params.id);
    if (!column) {
      return res.status(404).json({ message: 'Column not found' });
    }

    const access = await checkBoardEditorAccess(column.boardId, req.user._id);
    if (access.error) {
      return res.status(access.status).json({ message: access.error });
    }

    // Run all 3 cleanup operations concurrently
    await Promise.all([
      Board.findByIdAndUpdate(column.boardId, {
        $pull: { columnOrder: column._id },
      }),
      Task.deleteMany({ columnId: column._id }),
      column.deleteOne(),
    ]);

    res.json({ message: 'Column deleted successfully', columnId: column._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
