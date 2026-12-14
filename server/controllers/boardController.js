import Board from '../models/Board.js';
import Column from '../models/Column.js';
import Task from '../models/Task.js';

// @desc    Create a new board with 3 default columns
// @route   POST /api/boards
export const createBoard = async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) {
      return res.status(400).json({ message: 'Board title is required' });
    }

    // 1. Create the board
    const board = await Board.create({
      title,
      owner: req.user._id,
      members: [{ user: req.user._id, role: 'admin' }],
    });

    // 2. Create 3 default columns in parallel
    const defaultTitles = ['To Do', 'In Progress', 'Done'];
    const createdColumns = await Promise.all(
      defaultTitles.map((colTitle) =>
        Column.create({ title: colTitle, boardId: board._id })
      )
    );

    // 3. Save their IDs in columnOrder
    board.columnOrder = createdColumns.map((col) => col._id);
    await board.save();

    res.status(201).json({ board, columns: createdColumns });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all boards where user is a member
// @route   GET /api/boards
export const getMyBoards = async (req, res) => {
  try {
    const boards = await Board.find({ 'members.user': req.user._id })
      .populate('owner', 'name email')
      .sort({ updatedAt: -1 });

    res.json(boards);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getBoardById = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    // Check if the logged-in user is a member of this board
    const isMember = board.members.some(
      (member) => member.user._id.toString() === req.user._id.toString()
    );

    if (!isMember) {
      return res.status(403).json({ message: 'Access denied: Not a board member' });
    }

    // Fetch columns and tasks for this board concurrently
    const [columns, tasks] = await Promise.all([
      Column.find({ boardId: board._id }),
      Task.find({ boardId: board._id }).populate('assignee', 'name email'),
    ]);

    res.json({ board, columns, tasks });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};