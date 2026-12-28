import Board from '../models/Board.js';
import Column from '../models/Column.js';
import Task from '../models/Task.js';
import User from '../models/User.js';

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

// @desc    Rename a board
// @route   PUT /api/boards/:id
export const updateBoard = async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) {
      return res.status(400).json({ message: 'New board title is required' });
    }

    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    // Only board admins can rename the board
    const member = board.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );

    if (!member || member.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: Only admins can rename this board' });
    }

    board.title = title;
    await board.save();

    res.json(board);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a board along with all its columns and tasks
// @route   DELETE /api/boards/:id
export const deleteBoard = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    // Strictly check if the logged-in user is the original owner
    if (board.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: Only the board owner can delete it' });
    }

    // Delete all tasks, all columns, and the board concurrently
    await Promise.all([
      Task.deleteMany({ boardId: board._id }),
      Column.deleteMany({ boardId: board._id }),
      board.deleteOne(),
    ]);

    res.json({ message: 'Board and all associated data deleted', boardId: board._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// @desc    Invite a user to a board by email
// @route   POST /api/boards/:id/members
export const addBoardMember = async (req, res) => {
  try {
    const { email, role } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'User email is required' });
    }

    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    // Only board admins can invite new members
    const requester = board.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );
    if (!requester || requester.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: Only admins can invite members' });
    }

    // Find the user being invited
      const userToInvite = await User.findOne({ email: email.toLowerCase().trim() });
    if (!userToInvite || !userToInvite.isVerified) {
      return res.status(404).json({ message: 'No verified user found with that email' });
    }


    // Prevent duplicate membership
    const alreadyMember = board.members.some(
      (m) => m.user.toString() === userToInvite._id.toString()
    );
    if (alreadyMember) {
      return res.status(400).json({ message: 'User is already a member of this board' });
    }

    board.members.push({
      user: userToInvite._id,
      role: role || 'editor',
    });
    await board.save();

      const updatedBoard = await Board.findById(board._id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    res.status(201).json(updatedBoard);


    res.status(201).json(updatedBoard);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Reorder columns on a board
// @route   PATCH /api/boards/:id/reorder-columns
export const reorderColumns = async (req, res) => {
  try {
    const { columnOrder } = req.body;
    if (!Array.isArray(columnOrder)) {
      return res.status(400).json({ message: 'columnOrder array is required' });
    }

    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    // Only admins or editors can reorder columns
    const member = board.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );
    if (!member || member.role === 'viewer') {
      return res.status(403).json({ message: 'Access denied: Insufficient permissions' });
    }

    board.columnOrder = columnOrder;
    await board.save();

    res.json({ message: 'Columns reordered', columnOrder: board.columnOrder });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a board member's role (admin, editor, viewer)
// @route   PATCH /api/boards/:id/members/:userId
export const updateMemberRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!['admin', 'editor', 'viewer'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    // Only board admins can change roles
    const requester = board.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );
    if (!requester || requester.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: Only admins can change roles' });
    }

    // Prevent demoting the original board owner
    if (board.owner.toString() === req.params.userId) {
      return res.status(400).json({ message: 'Cannot change the role of the board owner' });
    }

    const targetMember = board.members.find(
      (m) => m.user.toString() === req.params.userId
    );
    if (!targetMember) {
      return res.status(404).json({ message: 'Member not found on this board' });
    }

    targetMember.role = role;
    await board.save();

    const updatedBoard = await Board.findById(board._id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    res.json(updatedBoard);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Remove a member from a board
// @route   DELETE /api/boards/:id/members/:userId
export const removeBoardMember = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    const requester = board.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );
    if (!requester || requester.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: Only admins can remove members' });
    }

    if (board.owner.toString() === req.params.userId) {
      return res.status(400).json({ message: 'Cannot remove the board owner' });
    }

    board.members = board.members.filter(
      (m) => m.user.toString() !== req.params.userId
    );
    await board.save();

    const updatedBoard = await Board.findById(board._id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    res.json(updatedBoard);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


