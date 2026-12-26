import Board from '../models/Board.js';
import Column from '../models/Column.js';
import Task from '../models/Task.js';

// Shared helper to verify admin or editor access on a board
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

// @desc    Create a new task inside a column
// @route   POST /api/tasks
export const createTask = async (req, res) => {
  try {
    const { title, description, boardId, columnId, assignee, priority, dueDate } = req.body;

    if (!title || !boardId || !columnId) {
      return res.status(400).json({ message: 'Title, boardId, and columnId are required' });
    }

    const access = await checkBoardEditorAccess(boardId, req.user._id);
    if (access.error) {
      return res.status(access.status).json({ message: access.error });
    }

    const column = await Column.findById(columnId);
    if (!column || column.boardId.toString() !== boardId) {
      return res.status(404).json({ message: 'Column not found in this board' });
    }

    // 1. Create the task
    const task = await Task.create({
      title,
      description,
      boardId,
      columnId,
      assignee: assignee || null,
      priority: priority || 'medium',
      dueDate: dueDate || null,
    });

    // 2. Append task._id to the column's taskOrder array
    await Column.findByIdAndUpdate(columnId, {
      $push: { taskOrder: task._id },
    });

    const populatedTask = await task.populate('assignee', 'name email');
    res.status(201).json(populatedTask);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// @desc    Update task details (title, description, priority, assignee, dueDate, labels, checklist)
// @route   PUT /api/tasks/:id
export const updateTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const board = await Board.findById(task.boardId);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    const member = board.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );
    if (!member || member.role === 'viewer') {
      return res.status(403).json({ message: 'Access denied: Viewers cannot edit tasks' });
    }

    const { title, description, priority, assignee, dueDate, labels, checklist } = req.body;

    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (priority !== undefined) task.priority = priority;
    if (assignee !== undefined) task.assignee = assignee;
    if (dueDate !== undefined) task.dueDate = dueDate;
    if (labels !== undefined) task.labels = labels;
    if (checklist !== undefined) task.checklist = checklist;

    await task.save();
    const populatedTask = await Task.findById(task._id).populate('assignee', 'name email');

    return res.json(populatedTask);
  } catch (error) {
    if (!res.headersSent) {
      return res.status(500).json({ message: error.message });
    }
  }
};

// @desc    Delete a task and remove its ID from Column.taskOrder
// @route   DELETE /api/tasks/:id
export const deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const access = await checkBoardEditorAccess(task.boardId, req.user._id);
    if (access.error) {
      return res.status(access.status).json({ message: access.error });
    }

    await Promise.all([
      Column.findByIdAndUpdate(task.columnId, {
        $pull: { taskOrder: task._id },
      }),
      task.deleteOne(),
    ]);

    res.json({ message: 'Task deleted successfully', taskId: task._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// @desc    Move a task within the same column or across columns (drag-and-drop)
// @route   PATCH /api/tasks/move
export const moveTask = async (req, res) => {
  try {
    const { taskId, sourceColumnId, destColumnId, destinationIndex } = req.body;

    if (!taskId || !sourceColumnId || !destColumnId || destinationIndex === undefined) {
      return res.status(400).json({
        message: 'taskId, sourceColumnId, destColumnId, and destinationIndex are required',
      });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const access = await checkBoardEditorAccess(task.boardId, req.user._id);
    if (access.error) {
      return res.status(access.status).json({ message: access.error });
    }

    // Case A: Moving within the SAME column
    if (sourceColumnId === destColumnId) {
      const column = await Column.findById(sourceColumnId);
      if (!column) {
        return res.status(404).json({ message: 'Column not found' });
      }

      // Filter out the dragged task ID, then splice it into the new index
      const updatedOrder = column.taskOrder.filter(
        (id) => id.toString() !== taskId.toString()
      );
      updatedOrder.splice(destinationIndex, 0, task._id);

      column.taskOrder = updatedOrder;
      await column.save();

      return res.json({
        message: 'Task reordered within column',
        taskId,
        sourceColumnId,
        destColumnId,
        destinationIndex,
      });
    }

    // Case B: Moving ACROSS two different columns
    await Promise.all([
      Column.findByIdAndUpdate(sourceColumnId, {
        $pull: { taskOrder: task._id },
      }),
      Column.findByIdAndUpdate(destColumnId, {
        $push: {
          taskOrder: {
            $each: [task._id],
            $position: destinationIndex,
          },
        },
      }),
      Task.findByIdAndUpdate(taskId, {
        columnId: destColumnId,
      }),
    ]);

    res.json({
      message: 'Task moved across columns',
      taskId,
      sourceColumnId,
      destColumnId,
      destinationIndex,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
